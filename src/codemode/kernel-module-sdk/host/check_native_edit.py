def _check_native_edit(path, edits, before, after):
    try:
        _check_file_call("edit", path=path, edits=edits)
        # The native result carries a SHA-256 hex string; only its width matters here.
        _edit_result(path, before, after, len(edits), "0" * 64)
    except ValueError as error:
        raise ValueError(f"{path!r}: {error}; batch not written") from error
