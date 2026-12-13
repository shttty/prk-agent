def _workspace_args(op, meta, address):
    if op == "edit":
        if set(meta) != {"path", "edits"} or type(meta["edits"]) is not int or meta["edits"] < 1:
            raise ValueError("workspace edit requires a positive replacement count")
    elif op != "write" or set(meta) != {"path"}:
        raise ValueError("invalid workspace mutation metadata")
    if not os.path.isabs(_text(address, "socket", True)):
        raise ValueError("workspace file socket must be absolute")

    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as source:
        # Limit idle time per socket read, not the duration of the whole transfer.
        source.settimeout(5)
        source.connect(address)
        with source.makefile("r", encoding="utf-8", newline="\n") as stream:
            line = stream.readline()
            if not line.endswith("\n") or stream.read(1):
                raise ValueError("workspace file socket requires one complete frame")
    args = json.loads(line)
    if not isinstance(args, dict) or args.get("path") != meta["path"]:
        raise ValueError("workspace file path mismatch")
    if op == "edit" and (not isinstance(args.get("edits"), list) or len(args["edits"]) != meta["edits"]):
        raise ValueError("workspace edit replacement count mismatch")
    return args
