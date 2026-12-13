def send_frame(ctx, data):
    if ctx.stopping.is_set() or ctx.process.poll() is not None:
        raise ValueError("remote extension generation is not running")
    if not 1 <= len(data) <= MAX_FRAME_BYTES:
        raise ValueError("invalid remote extension frame length")
    try:
        ctx.outgoing.put_nowait(data)
    except queue.Full:
        raise ValueError("remote extension IPC send queue is full")
    # Never await a host reply here: it may be awaiting a reverse Gateway call.

