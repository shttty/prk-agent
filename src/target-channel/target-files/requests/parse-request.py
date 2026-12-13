def _request(op, cwd, args):
    fields = {"read": {"offset", "limit"}, "edit": {"edits"}, "write": {"content"}}
    if not isinstance(args, dict) or set(args) - ({"path"} | fields[op]):
        raise ValueError("unknown files request field")
    cwd = _text(cwd, "cwd", True)
    if not os.path.isabs(cwd):
        raise ValueError("cwd must be absolute")
    path = _text(args.get("path"), "path", True)
    if op == "read":
        for key, maximum in (("offset", 9007199254740991), ("limit", MAX_READ_LINES)):
            value = args.get(key, 1 if key == "offset" else MAX_READ_LINES)
            if type(value) is not int or not 1 <= value <= maximum:
                raise ValueError(key + " must be a positive integer at most " + str(maximum))
    elif op == "edit":
        edits = args.get("edits")
        if not isinstance(edits, list) or not edits:
            raise ValueError("edits must contain at least one replacement")
        for edit in edits:
            if not isinstance(edit, dict) or set(edit) != {"oldText", "newText"}:
                raise ValueError("each edit requires only oldText and newText")
            _text(edit["oldText"], "oldText")
            _text(edit["newText"], "newText")
    else:
        _text(args.get("content"), "content")
    path = os.path.expanduser(path)
    return os.path.realpath(path if os.path.isabs(path) else os.path.join(cwd, path))

