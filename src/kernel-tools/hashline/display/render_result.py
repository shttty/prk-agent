from .render_edit_batch import _render_edit_batch
from .render_line import _render


def __str__(ctx, shape=None):
    output = []
    if "files" in ctx and "omitted_diff_rows" in ctx:
        return _render_edit_batch(ctx, shape)
    rows = [] if shape is not None else None
    if "files" in ctx:
        if shape is not None:
            shape.update(kind="grep", rows=rows)
        for file in ctx["files"]:
            path = file["path"]
            output.append(f"[{path!r}]")
            if rows is not None:
                rows.append(("file", path))
            output.extend(_render(row, rows) for row in file["lines"])
        if ctx["limit_reached"] or ctx["output_limited"]:
            output.append("[Search output limited; narrow the search.]")
        if not ctx["files"]:
            output.append("[No matches returned.]")
        if "warning" in ctx:
            output.append(f"[Search incomplete: {ctx['warning']}]")
    elif "mime_type" in ctx:
        output.append(f"Read image file [{ctx['mime_type']}]: {ctx['path']}")
    else:
        if "next_offset" in ctx:
            path = ctx["path"]
            output.append(f"[{path!r}]")
            if shape is not None:
                shape.update(kind="read", rows=rows)
                rows.append(("file", path))
        elif shape is not None and "diff" in ctx:
            shape.update(kind="sub" if "replacements" in ctx else "edit", path=ctx["path"], rows=rows)
        output.extend(_render(row, rows) for row in ctx.get("lines", ctx.get("diff", [])))
        if "written" in ctx:
            output.append(f"[Wrote {ctx['written']} characters.]")
        if ctx.get("next_offset") is not None:
            output.append(f"[Continue with read(path, offset={ctx['next_offset']}).]")
        if "diff" in ctx:
            if ctx.get("dry_run"):
                output.append("[Preview; diff refs are not registered.]")
            elif any(row["kind"] == "-" for row in ctx["diff"]):
                output.append("[- references are old; + and context references are current.]")
            if ctx["truncated"]:
                output.append(f"[{ctx['omitted_diff_rows']} diff rows not fully shown.]")
            if not ctx["diff"] and not ctx["truncated"]:
                output.append("[No changes made.]")
    output.extend(part["text"] for part in ctx.get("tool_content", []) if part.get("type") == "text" and part.get("text"))
    return "\n".join(output)
