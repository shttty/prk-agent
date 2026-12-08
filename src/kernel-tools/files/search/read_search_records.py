def search_records(child, *, counts=False):
    """rg --null writes a NUL after each path, then a newline after any count."""
    pending, path = b"", None
    while chunk := child.stdout.read1(8192):
        pending += chunk
        while True:
            field, separator, rest = pending.partition(b"\n" if path is not None else b"\0")
            if not separator:
                break
            pending = rest
            if path is not None:
                yield path, int(field)
                path = None
            elif counts:
                path = field
            else:
                yield field, None
    child.wait()
    if pending or path is not None:
        raise RuntimeError("grep: incomplete rg output")
