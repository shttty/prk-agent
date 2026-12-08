from ..assemble_error import HashlineError
from ..call_file_tool import _call
from ..display.assemble_result import _Result
from ..display.measure_display_row import _size
from ..display.render_diff import _diff
from ..display.render_edit_batch import _file_header
from ..hashline_limits import _BUDGET
from .refresh_edit import refresh_edit


def run_edits(ctx, plans, *, batch, dry_run=False, skipped_lines=None):
    files, written = [], []
    budget = _BUDGET
    for index, plan in enumerate(plans):
        path, changes, updated = plan.path, plan.changes, plan.after
        content, formatted = [], False
        if not dry_run:
            outcome = None
            try:
                if ctx.trace is not None:
                    ctx.trace("write", path)
                outcome = _call(ctx, "edit", **plan.args)
                written.append(outcome.get("path") or path)
                path, updated, changes, formatted = refresh_edit(ctx, plan, outcome)
                content = outcome.get("content", [])
            except Exception as cause:
                ctx.invalidate_refs(path)
                if outcome is not None and written[-1] != path:
                    ctx.invalidate_refs(written[-1])
                if not batch:
                    raise
                unwritten = [pending.path for pending in plans[index + 1:]]
                status = "write unconfirmed" if outcome is None else "write confirmed; refresh failed"
                error = HashlineError(f"Edit stopped at {path!r} ({status}): {cause}\n"
                                      f"Written: {written!r}\nNot attempted (unwritten): {unwritten!r}")
                error.completed = files
                raise error from cause
        replacements = plan.replacements if skipped_lines is not None else None
        header, diff_budget = None, budget
        if batch:
            title = _file_header(path, replacements)
            size = len((title + "\n").encode("utf-8"))
            if size <= budget:
                header = title
                budget -= size
                diff_budget = budget
            else:
                diff_budget = 0
        result = _diff(ctx, path, plan.before, updated, changes, budget=diff_budget, publish=not dry_run)
        result._display_header = header
        result.update(tool_content=content, formatted=formatted)
        if replacements is not None:
            result.update(replacements=replacements, dry_run=dry_run)
        budget -= sum(_size(row) for row in result["diff"])
        files.append(result)
    if not batch:
        return files[0]
    result = _Result(files=files,
                     omitted_diff_rows=sum(file["omitted_diff_rows"] for file in files))
    if skipped_lines is not None:
        result.update(dry_run=dry_run, skipped_lines=skipped_lines)
    return result
