from .render_line import _render


def _file_header(path, replacements):
    count = f": {replacements} literal replacements" if replacements is not None else ""
    return f"[{path!r}{count}]"


def _render_edit_batch(batch, shape=None):
    skipped = batch.get("skipped_lines", 0)
    skipped_message = f"[{skipped} selected lines did not contain old.]" if skipped else ""
    if not batch["files"]:
        return "[No replacements.]" + ("\n" + skipped_message if skipped else "")
    output = ["[Preview; diff refs are not registered.]" if batch.get("dry_run") else
              "[- references are old; + and context references are current.]"]
    rows = [("text",)] if shape is not None else None
    if shape is not None:
        shape.update(kind="sub" if "skipped_lines" in batch else "edit", rows=rows)
    omitted_files = 0
    for file in batch["files"]:
        if file._display_header is None:
            omitted_files += 1
            continue
        output.append(file._display_header)
        if rows is not None:
            rows.append(("file", file["path"]))
        output.extend(_render(row, rows) for row in file["diff"])
    if batch["omitted_diff_rows"]:
        output.append(f"[{batch['omitted_diff_rows']} diff rows not fully shown.]")
    if omitted_files:
        output.append(f"[{omitted_files} file summaries not shown; inspect result['files'].]")
    if skipped:
        output.append(skipped_message)
    return "\n".join(output)
