def handle_worktree(command):
    op = command.get("op")
    fields = {
        "create": {"cwd", "sessionId"},
        "patch": {"repoRoot", "worktreeRoot", "baseCommit", "path"},
        "readPatch": {"path", "offset"},
        "release": {"sessionId"},
    }
    values = command
    if op == "release" and "baseCommit" in command:
        fields[op].add("baseCommit")
    if op == "release" and "delivered" in command:
        delivered = command["delivered"]
        if "baseCommit" not in command or not isinstance(delivered, dict) or set(delivered) != {"path"}:
            raise ValueError("Invalid delivered patch")
        fields[op].add("delivered")
        values = {**command, **delivered}
    if op not in fields or set(command) != {"id", "mod", "op"} | fields[op]:
        raise ValueError("Invalid worktree request fields or operation")
    for key in values.keys() - {"id", "mod", "op", "offset", "delivered"}:
        value = values[key]
        if not isinstance(value, str) or not value or "\0" in value or len(value) > 4096:
            raise ValueError("Invalid worktree field: " + key)
        if key in ("cwd", "repoRoot", "worktreeRoot", "path") and not os.path.isabs(value):
            raise ValueError(key + " must be absolute")
    if "baseCommit" in values and not re.fullmatch(r"[0-9a-f]{40,64}", values["baseCommit"]):
        raise ValueError("Invalid baseCommit")
    if op == "create":
        return create_worktree(command)
    if op == "patch":
        return create_worktree_patch(command)
    if op == "release":
        return release_worktree(command)
    offset = command["offset"]
    if type(offset) is not int or not 0 <= offset <= PATCH_MAX_BYTES:
        raise ValueError("Invalid patch offset")
    with open(command["path"], "rb") as source:
        source.seek(offset)
        return {"data": base64.b64encode(source.read(PATCH_CHUNK_BYTES)).decode("ascii")}
