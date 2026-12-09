from .render_edit_batch import _render_edit_batch
from .render_line import _render


def __str__(ctx):
    output = []
    if "files" in ctx and "omitted_diff_rows" in ctx:
        return _render_edit_batch(ctx)
    if "files" in ctx:
        for file in ctx["files"]:
            output.append(f"[{file['path']!r}]")
            output.extend(_render(row) for row in file["lines"])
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
            output.append(f"[{ctx['path']!r}]")
        output.extend(_render(row) for row in ctx.get("lines", ctx.get("diff", [])))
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
