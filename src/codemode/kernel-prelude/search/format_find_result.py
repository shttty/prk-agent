from datetime import datetime as _find_result_datetime


def _find_result_string(ctx, shape=None):
    rows = [] if shape is not None else None
    output = [_find_result_row(entry, rows) for entry in ctx["entries"]] or ["[]"]
    if shape is not None:
        shape.update(kind="find", rows=rows)
    if ctx["limit_reached"]:
        output.append("[truncated: entry limit reached; narrow pattern/path or increase limit (max 1000).]")
    if ctx["output_limited"]:
        output.append("[truncated: 50KB output limit reached; narrow pattern/path.]")
    return "\n".join(output)


def _find_result_row(entry, rows=None):
    mtime = _find_result_datetime.fromtimestamp(entry["mtime"]).isoformat(timespec="seconds")
    kind = f"{entry['kind']:<7} "
    size = f"{entry['size']:>8} B  "
    if rows is not None:
        rows.append(("find", len(kind), len(size), len(mtime) + 2))
    return f"{kind}{size}{mtime}  {entry['path']!r}"
