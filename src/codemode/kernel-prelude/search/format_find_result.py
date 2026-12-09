from datetime import datetime as _find_result_datetime


def _find_result_string(ctx):
    output = [_find_result_row(entry) for entry in ctx["entries"]] or ["[]"]
    if ctx["limit_reached"]:
        output.append("[truncated: entry limit reached; narrow pattern/path or increase limit (max 1000).]")
    if ctx["output_limited"]:
        output.append("[truncated: 50KB output limit reached; narrow pattern/path.]")
    return "\n".join(output)


def _find_result_row(entry):
    mtime = _find_result_datetime.fromtimestamp(entry["mtime"]).isoformat(timespec="seconds")
    return f"{entry['kind']:<7} {entry['size']:>8} B  {mtime}  {entry['path']!r}"
