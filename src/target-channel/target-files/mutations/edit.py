def _edit(path, command, include_diff, check_active):
    metadata = _metadata(path)
    _check_editors(path)
    with open(path, "rb") as source:
        raw = source.read()
    original = raw.decode("utf-8")
    if "\0" in original:
        raise ValueError("UTF-8 text required; binary/NUL is unsupported")
    ending = _ending(original)
    before = _normalize(original)
    del original
    after = before
    for index, edit in enumerate(command["edits"]):
        old, new = _normalize(edit["oldText"]), _normalize(edit["newText"])
        if not old and after:
            raise ValueError("Empty oldText is allowed only for an empty file; nothing written")
        position = after.find(old)
        if position < 0:
            raise ValueError("edits[" + str(index) + "].oldText did not match; nothing written")
        if after.find(old, position + 1) >= 0:
            raise ValueError("edits[" + str(index) + "].oldText is ambiguous; nothing written")
        after = after.replace(old, new, 1)
    details = {"path": path}
    if before == after:
        details["hash"] = hashlib.sha256(raw).hexdigest()
        if include_diff:
            details.update(diff="", patch="")
        return _result("No changes made to " + path + ".", details)
    bom = _BOM if raw.startswith(_BOM) else b""
    del raw
    if include_diff:
        details.update(_diff(path, before, after))
    del before
    data = bom + after.replace("\n", ending).encode("utf-8")
    details["hash"] = hashlib.sha256(data).hexdigest()
    result = _result("Successfully replaced " + str(len(command["edits"])) + " block(s) in " + path + ".", details)
    _atomic(path, data, metadata, check_active)
    return result


