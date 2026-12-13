def mutate(op, cwd, args, *, include_diff=True, check_active=None):
    if op not in ("edit", "write"):
        raise ValueError("workspace file mutation requires edit or write")
    path = _request(op, cwd, args)
    if op == "edit":
        return _edit(path, args, include_diff, check_active)
    return _write(path, args, check_active)
