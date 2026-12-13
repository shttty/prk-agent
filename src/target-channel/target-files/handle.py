def handle(command):
    op, cwd, meta = command.get("name"), command.get("cwd"), command.get("args")
    fields = {"id", "mod", "op", "name", "args", "cwd"}
    if op != "read":
        fields.add("socket")
    if command.get("op") != "workspace" or set(command) != fields or not isinstance(meta, dict):
        raise ValueError("invalid workspace file request")
    if op == "read":
        path = _request(op, cwd, meta)
        return _result(KERNEL_READ_NOTICE, {"path": path})
    args = _workspace_args(op, meta, command["socket"])
    return mutate(op, cwd, args, include_diff=False)
