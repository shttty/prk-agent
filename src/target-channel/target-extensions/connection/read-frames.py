def read_frames(ctx, enqueue_file):
    try:
        with ctx.connection.makefile("rb") as stream:
            while not ctx.stopping.is_set():
                line = stream.readline(MAX_FRAME_BYTES + 2)
                if not line or ctx.stopping.is_set():
                    return
                if len(line) > MAX_FRAME_BYTES + 1:
                    raise ValueError("remote extension frame exceeds the byte limit")
                if not line.endswith(b"\n"):
                    raise ValueError("remote extension socket ended during a frame")
                frame = json.loads(line.decode("utf-8"))
                if not isinstance(frame, dict):
                    raise ValueError("remote extension frame must be an object")
                if frame.get("kind") == "workspaceFile":
                    submit_workspace_file(ctx, frame, enqueue_file)
                elif frame.get("kind") == "workspaceResult":
                    raise ValueError("unexpected workspace result from remote extension")
                else:
                    publish_frame_chunks(ctx, memoryview(line)[:-1])
                del line, frame
    except (OSError, ValueError) as error:
        if not ctx.stopping.is_set():
            publish_log(ctx, "stderr", "Remote extension IPC: " + str(error) + "\n")
    finally:
        terminate_child(ctx)

