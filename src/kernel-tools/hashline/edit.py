from .assemble_error import HashlineError
from .content.validate_text import _text
from .hashline_limits import _REF
from .references.resolve_path import _path
from .replacements.apply_edit import _edit

_MISSING = object()


def edit(ctx, path, target, text=_MISSING):
    """Validate displayed refs, call native edit, and refresh from post-hook disk bytes."""
    if isinstance(target, list):
        if text is not _MISSING or not target:
            raise ValueError("edit(path, edits) requires a nonempty list of (target, text) tuples, with no separate text")
        edits = target
    elif isinstance(target, str) and text is not _MISSING:
        edits = [(target, text)]
    else:
        raise ValueError("Use edit(path, target, text) or edit(path, edits) with (target, text) tuples")
    return _edit(ctx, _path(path), [_parse_edit(item) for item in edits])


def _parse_edit(item):
    if not isinstance(item, tuple) or len(item) != 2 or not isinstance(item[0], str):
        raise ValueError("Each edit must be a (target, text) tuple with a string target")
    target, text = item
    _text(text)
    insert, separator, anchor = target.partition(":")
    if separator:
        if insert not in ("before", "after"):
            raise HashlineError("Use N#hhh, N#hhh..M#hhh, before:N#hhh or after:N#hhh as the edit target")
        start = end = _parse_ref(anchor)
    else:
        insert = None
        first, span, last = target.partition("..")
        start = _parse_ref(first)
        end = _parse_ref(last) if span else start
        if end[0] < start[0]:
            raise HashlineError("Edit range is reversed")
    return start, end, insert, text


def _parse_ref(anchor):
    match = _REF.fullmatch(anchor)
    if not match:
        raise HashlineError("Use N#hhh, N#hhh..M#hhh, before:N#hhh or after:N#hhh as the edit target")
    return int(match[1]), int(match[2], 16)
