def _file_call(name, **args):
    """Return the native file-tool outcome after SDK hooks; no second kernel execute."""
    return _host._callback("gateway", _check_file_call(name, **args))


def _check_file_call(name, **args):
    """Validate the callback envelope locally, without sending it."""
    if name not in ("read", "edit", "write"):
        raise ValueError("file_call supports read/edit/write only")
    request = {"name": name, "args": args, "result": "file"}
    payload = json.dumps(request, ensure_ascii=False)
    if len(payload.encode("utf-8")) > MAX_REQUEST_BYTES:
        raise ValueError("File callback request exceeds 1 MiB")
    return request
