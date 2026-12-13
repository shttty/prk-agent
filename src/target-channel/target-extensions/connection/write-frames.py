def write_frames(ctx):
    try:
        with ctx.connection.makefile("wb") as stream:
            while not ctx.stopping.is_set():
                try:
                    frame = ctx.outgoing.get(timeout=0.2)
                except queue.Empty:
                    continue
                stream.write(frame)
                stream.write(b"\n")
                stream.flush()
                del frame
    except (OSError, ValueError) as error:
        if not ctx.stopping.is_set():
            publish_log(ctx, "stderr", "Remote extension IPC: " + str(error) + "\n")
        terminate_child(ctx)

