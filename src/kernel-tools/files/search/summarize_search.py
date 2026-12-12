import os
from pathlib import Path
from .read_search_records import search_records


class _Summary(dict):
    def __str__(self, shape=None):
        rows = [] if shape is not None else None
        lines = [_summary_line(row, rows) for row in self["files"]] or ["[No matches returned.]"]
        if shape is not None:
            shape.update(kind="grep", rows=rows)
        if self["truncated"]:
            lines.append("[Search output limited; narrow the search.]")
        if "warning" in self:
            lines.append(f"[Search incomplete: {self['warning']}]")
        return "\n".join(lines)

    __repr__ = _prk_render = __str__

    def _repr_pretty_(self, printer, cycle):
        printer.text(str(self))


def summarize_search(stream, includes, limit, counts):
    result = _Summary(files=[], truncated=False, limit_reached=False, output_limited=False)
    size = 0
    for raw, count in search_records(stream, counts=counts):
        if not includes(raw):
            continue
        if len(result["files"]) >= limit:
            result["limit_reached"] = result["truncated"] = True
            break
        path = str(Path(os.fsdecode(raw)).resolve())
        row = {"path": path, "count": count} if counts else path
        size += len((_summary_line(row) + "\n").encode("utf-8"))
        if size > 50 * 1024 - 256:
            result["output_limited"] = result["truncated"] = True
            break
        result["files"].append(row)
    return result


def _summary_line(row, rows=None):
    count = "" if isinstance(row, str) else f"{row['count']:>7}  "
    if rows is not None:
        rows.append(("count", len(count)) if count else ("path",))
    return count + repr(row["path"] if count else row)
