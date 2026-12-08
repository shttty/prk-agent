from .assemble_error import HashlineError
from .content.validate_text import _text
from .hashline_limits import _REF
from .references.resolve_path import _path
from .replacements.plan_edit import plan_edit
from .replacements.run_edits import run_edits

_MISSING = object()


def edit(ctx, path, target=None, text=_MISSING):
    """Validate every file before submitting any native edit callback."""
    if isinstance(path, dict):
        if target is not None or text is not _MISSING or not path:
            raise ValueError("edit(files) requires a nonempty dict of path-to-edits lists, with no separate target or text")
        batch = {}
        for name, operations in path.items():
            resolved = _edit_path(name)
            if resolved in batch:
                raise ValueError(f"Batch edit paths must name distinct files: {resolved}")
            batch[resolved] = _parse_edits(operations)
        plans = [plan_edit(ctx, name, operations) for name, operations in batch.items()]
        return run_edits(ctx, plans, batch=True)
    if isinstance(target, list) and text is _MISSING:
        parsed = _parse_edits(target)
    elif isinstance(target, list):
        raise ValueError("edit(path, edits) accepts no separate text")
    elif isinstance(target, str) and text is not _MISSING:
        parsed = [_parse_edit((target, text))]
    else:
        raise ValueError("Use edit(path, target, text) or edit(path, edits)")
    return run_edits(ctx, [plan_edit(ctx, _edit_path(path), parsed)], batch=False)


def _edit_path(path):
    if not isinstance(path, str) or not path:
        raise ValueError("Edit path must be a nonempty string")
    _text(path)
    return _path(path)


def _parse_edits(items):
    if not isinstance(items, list) or not items:
        raise ValueError("Each file requires a nonempty list of edit tuples")
    return [_parse_edit(item) for item in items]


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
