import hashlib
from pathlib import Path
from .call_file_tool import _call
from .hashline_limits import _ROWS, _BUDGET
from .references.resolve_path import _path
from .content.validate_text import _text
from .content.verify_write_snapshot import verify_write_snapshot
from .content.scan_page import _scan
from .display.create_display_row import _row
from .display.measure_display_row import _size
from .display.assemble_result import _Result


_HASH_CHUNK_BYTES = 256 * 1024
_MISSING = object()


def write(ctx, path, content=_MISSING, *, reason=None):
    """Validate the whole batch before calling native write for any file."""
    if reason is not None:
        _text(reason)
        if not reason.strip():
            raise ValueError("Write reason must be nonempty")
    if not isinstance(path, dict):
        return _write(ctx, _prepare(ctx, path, content, reason), content, reason)
    if content is not _MISSING or not path:
        raise ValueError("write(files) requires a nonempty dict of path-to-content strings, with no separate content")
    prepared = [(_prepare(ctx, name, value, reason), value) for name, value in path.items()]
    paths = {Path(name) for name, _ in prepared}
    if len(paths) != len(prepared) or any(paths.intersection(name.parents) for name in paths):
        raise ValueError("Batch write paths must name distinct files and cannot be parents of one another")
    return [_write(ctx, name, value, reason) for name, value in prepared]


def _prepare(ctx, path, content, reason):
    if not isinstance(path, str) or not path:
        raise ValueError("Write path must be a nonempty string")
    _text(path)
    _text(content)
    path = _path(path)
    verify_write_snapshot(ctx, path, reason)
    return path


def _write(ctx, path, content, reason):
    if ctx.trace is not None:
        ctx.trace("write", path, *((reason,) if reason is not None else ()))
    outcome = _call(ctx, "write", path=path, content=content)
    ctx.invalidate_refs(path)
    actual_path = _path(outcome.get("path") or path)
    ctx.invalidate_refs(actual_path)
    details = outcome.get("details") or {}
    result = _Result(path=actual_path, written=len(content), tool_content=outcome.get("content", []))
    if details.get("hash"):
        digest = hashlib.sha256()
        with open(actual_path, "rb") as stream:
            while chunk := stream.read(_HASH_CHUNK_BYTES):
                digest.update(chunk)
        actual_hash = digest.hexdigest()
        result["formatted"] = actual_hash != details["hash"]
        if result["formatted"]:
            served = {}
            with open(actual_path, "rb") as stream:
                rows, size = [], 0
                for number, digest, text, length, _, _ in _scan(stream, actual_path, 1):
                    row = _row(actual_path, number, text, digest=digest, size=length)
                    if len(rows) >= _ROWS or size + _size(row) > _BUDGET:
                        break
                    rows.append(row)
                    served[number] = digest
                    size += _size(row)
            result["lines"] = rows
            ctx.shown[actual_path] = served
    return result
