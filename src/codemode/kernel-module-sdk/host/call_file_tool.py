def _file_call(name, **args):
    """Return post-hook content and the target executor’s path and write hash."""
    if name not in ("read", "edit", "write"):
        raise ValueError("file_call supports read/edit/write only")
    return _host._callback("gateway", {"name": name, "args": args, "result": "file"})
