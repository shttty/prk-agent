import hashlib
from ..alignment.align_sequences import _opcodes
from ..content.load_edit_file import _load
from ..references.resolve_path import _path


def refresh_edit(ctx, plan, outcome):
    """Refresh references from the native outcome, not from the planned diff."""
    path, lines, updated, changes = plan.path, plan.before, plan.after, plan.changes
    translated = plan.translated
    ctx.read_coverage.pop(path, None)
    actual_path = _path(outcome.get("path") or path)
    ctx.read_coverage.pop(actual_path, None)
    actual, _, actual_lines, _ = _load(actual_path, ctx.max_edit_bytes)
    details = outcome.get("details") or {}
    formatted = bool(details.get("hash") and hashlib.sha256(actual).hexdigest() != details["hash"])
    if actual != plan.data or actual_path != path:
        # The public tool outcome is authoritative after argument/result hooks.
        changes = [(a, b, c, d) for tag, a, b, c, d in _opcodes(lines, actual_lines) if tag != "equal"]
        updated = actual_lines
        if actual_path != path:
            ctx.shown.pop(path, None)
            translated = {}
            path = actual_path
    served = {}
    for number, digest in translated.items():
        index, delta, deleted = number - 1, 0, False
        for start, end, new_start, new_end in changes:
            if start <= index < end:
                deleted = True
                break
            if end <= index:
                delta += (new_end - new_start) - (end - start)
        if not deleted:
            served[number + delta] = digest
    ctx.shown[path] = served
    return path, updated, changes, formatted
