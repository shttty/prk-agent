from ..alignment.align_sequences import _opcodes
from ..content.hash_file import hash_file
from ..content.load_edit_file import _load
from ..references.resolve_path import _path


def refresh_edit(ctx, plan, outcome):
    """Refresh references from the native outcome, not from the planned diff."""
    path, lines, updated, changes = plan.path, plan.before, plan.after, plan.changes
    translated = plan.translated
    ctx.read_coverage.pop(path, None)
    actual_path = _path(outcome.get("path") or path)
    ctx.read_coverage.pop(actual_path, None)
    with open(actual_path, "rb") as stream:
        actual_hash = hash_file(stream)
        changed = actual_hash != plan.digest or actual_path != path
        if changed:
            stream.seek(0)
            _, updated = _load(stream)
    details = outcome.get("details") or {}
    formatted = bool(details.get("hash") and actual_hash != details["hash"])
    if changed:
        changes = [(a, b, c, d) for tag, a, b, c, d in _opcodes(lines, updated) if tag != "equal"]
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
