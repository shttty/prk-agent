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
    """Stream one page; total_lines remains None until this scan reaches EOF. A negative offset starts that many lines before EOF."""
    if offset is not None and (type(offset) is not int or offset == 0):
        raise ValueError("read offset must be a line number, or negative to count lines back from the end")
    if limit is not None and (type(limit) is not int or limit < 1):
        raise ValueError("read limit must be a positive integer")
    path, limit = _path(path), min(limit or _ROWS, _ROWS)
    image = _read_image(ctx, path)
    if image is not None:
        return image
    first = max(1, _line_count(path) + offset + 1) if offset is not None and offset < 0 else offset or 1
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
    return _Result(path=path, text=page.decode("utf-8"), lines=rows, total_lines=total,
                   truncated=following is not None or any(row["omitted"] for row in rows),
                   next_offset=following, tool_content=outcome.get("content", []))


def _line_count(path):
    """Lines as _scan numbers them: LF-delimited, a final LF ends the last line, an empty file has one line."""
    count, last = 0, b"\n"
    with open(path, "rb") as stream:
        while chunk := stream.read(1024 * 1024):
            count += chunk.count(b"\n")
            last = chunk[-1:]
    return count + (last != b"\n") or 1
