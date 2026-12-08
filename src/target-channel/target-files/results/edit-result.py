def _edit_result(path, before, after, blocks, digest):
    if before == after:
        return _result("No changes made to " + path + ".", {"diff": "", "patch": "", "hash": digest, "path": path})
    details = _diff(path, before, after)
    details.update({"hash": digest, "path": path})
    return _result("Successfully replaced " + str(blocks) + " block(s) in " + path + ".", details)
