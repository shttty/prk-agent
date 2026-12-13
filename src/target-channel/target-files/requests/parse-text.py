def _text(value, name, nonempty=False):
    # JSON escapes can produce lone surrogates. Reject them without encoding another full copy.
    if not isinstance(value, str) or (nonempty and not value) or re.search(r"[\0\ud800-\udfff]", value):
        raise ValueError(name + " must be a UTF-8 string without NUL" + (" and cannot be empty" if nonempty else ""))
    return value


