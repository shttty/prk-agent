import hashlib
import os
from .assemble_error import HashlineError
from .call_file_tool import _call
from .hashline_limits import _BOM, _ROWS, _BUDGET, _BYTES
from .references.resolve_path import _path
from .content.scan_page import _scan
from .content.read_image import _read_image
from .content.read_version import read_version
from .content.record_read_page import record_read_page
from .display.create_display_row import _row
from .display.measure_display_row import _size
from .display.assemble_result import _Result


def read(ctx, path, offset=None, limit=None):
    """Stream one page; total_lines remains None until this scan reaches EOF."""
    if offset is not None and (type(offset) is not int or offset < 1):
        raise ValueError("read offset must be a positive integer line number")
    if limit is not None and (type(limit) is not int or limit < 1):
        raise ValueError("read limit must be a positive integer")
    path, first, limit = _path(path), offset or 1, min(limit or _ROWS, _ROWS)
    image = _read_image(ctx, path)
    if image is not None:
        return image
    rows, served, size, total, following = [], {}, 0, None, None
    page = bytearray()
    with open(path, "rb") as stream:
        version = read_version(os.fstat(stream.fileno()))
        for number, digest, text, length, eof, raw in _scan(stream, path, first, capture_text=True):
            if eof:
                total = number
            if number < first:
                continue
            row = _row(path, number, text, digest=digest, size=length)
            if raw is None or size + _size(row) > _BUDGET:
                following = number
                break
            if rows:
                page.extend(raw)
            else:
                page = raw
                start = stream.tell() - len(raw)
            rows.append(row)
            served[number] = digest
            size += _size(row)
            if len(rows) == limit or len(page) >= _BYTES:
                following = None if eof else number + 1
                break
        if read_version(os.fstat(stream.fileno())) != version:
            raise HashlineError(f"{path} changed while reading; read it again")
    if not rows:
        raise ValueError("read offset is beyond the last line")
    outcome = _call(ctx, "read", path=path, offset=first, limit=len(rows))
    ctx.shown.setdefault(path, {}).update(served)
    prefix = _BOM if first == 1 and start else b""
    digest = hashlib.sha256(prefix)
    digest.update(page)
    span = (start - len(prefix), len(prefix) + len(page), digest.digest())
    record_read_page(ctx, path, version, first, rows[-1]["number"], total, span)
    result = _Result(path=path, text=page.decode("utf-8"), total_lines=total,
                     truncated=following is not None or any(row["omitted"] for row in rows),
                     next_offset=following, tool_content=outcome.get("content", []))
    result._display_rows = rows
    return result
