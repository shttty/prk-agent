def submit_workspace_file(ctx, frame, enqueue_file):
    request_id = frame.get("id")
    if not isinstance(request_id, str) or not request_id:
        raise ValueError("workspace file request requires a nonempty id")

    def reject(message):
        if ctx.stopping.is_set():
            return
        try:
            failure = {"kind": "workspaceResult", "id": request_id, "error": message}
            send_frame(ctx, json.dumps(failure, separators=(",", ":")).encode("utf-8"))
        except (ValueError, OSError) as error:
            # Wake the reader for teardown; never wait for shutdown on the files worker.
            ctx.stopping.set()
            try:
                ctx.connection.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass
            log_failure(str(error))

    def execute(files, startup_error):
        if ctx.stopping.is_set() or ctx.process.poll() is not None:
            return
        if startup_error is not None:
            reject(startup_error)
            return
        connected = False
        try:
            with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as peer:
                # Buffered socket I/O applies the timeout per read/write, not per transfer.
                peer.settimeout(5)
                peer.connect(address)
                connected = True
                reply = _workspace_mutation(ctx, peer, files, frame["op"], frame["cwd"])
                encoder = json.JSONEncoder(ensure_ascii=False, separators=(",", ":"), allow_nan=False)
                with peer.makefile("wb") as stream:
                    for part in encoder.iterencode(reply):
                        # A diff or patch can be a single JSON token. Encode it in bounded slices.
                        for start in range(0, len(part), 65536):
                            stream.write(part[start:start + 65536].encode("utf-8"))
                    stream.write(b"\n")
        except Exception as error:
            if not connected:
                reject(str(error) or type(error).__name__)
            elif not ctx.stopping.is_set():
                # The mutation may have committed. Only EOF on the data socket settles this call.
                log_failure(type(error).__name__)

    def log_failure(reason):
        try:
            publish_log(ctx, "stderr", "Workspace file transfer failed: " + reason + "\n")
        except (ValueError, OSError):
            # The host already sees the disconnect. A broken log channel must not stop files.
            pass

    try:
        if set(frame) != {"kind", "id", "op", "cwd", "socket"} or frame["op"] not in ("edit", "write"):
            raise ValueError("invalid workspace file request")
        absolute_path(frame["cwd"])
        address = absolute_path(frame["socket"])
        if os.path.dirname(address) != os.path.abspath(ctx.directory):
            raise ValueError("workspace file socket must belong to this generation")
        enqueue_file(execute)
    except ValueError as error:
        reject(str(error))
    except queue.Full:
        reject("files request queue is full")


def _workspace_mutation(ctx, peer, files, op, cwd):
    watch = select.poll()
    watch.register(peer, select.POLLIN)

    def check_active():
        # The host keeps its write side open after the one line. EOF means cancellation.
        if ctx.stopping.is_set() or ctx.process.poll() is not None or watch.poll(0):
            raise ValueError("workspace file request cancelled")

    try:
        with peer.makefile("r", encoding="utf-8", newline="\n") as stream:
            line = stream.readline()
        if not line.endswith("\n"):
            raise ValueError("incomplete workspace file arguments")
        args = json.loads(line)
        del line
        check_active()
        return {"result": files.mutate(op, cwd, args, check_active=check_active)}
    except Exception as error:
        return {"error": str(error) or type(error).__name__}
