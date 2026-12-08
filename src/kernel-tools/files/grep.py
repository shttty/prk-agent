from typing import Literal, Optional, Union
from prk_tool import tool
from .file_state import _ctx
from .file_types import GrepResult, GrepSummaryResult
from .search.open_file_search import file_search
from .search.read_search_hits import hits
from .search.summarize_search import summarize_search

@tool
def grep(pattern: str, path: str = ".", glob: Optional[str] = None, ignore_case: bool = False, literal: bool = False,
         context: int = 0, limit: int = 100, *, mode: Literal["lines", "files", "count"] = "lines",
         gitignore: bool = True) -> Union[GrepResult, GrepSummaryResult]:
    """Search content: lines with edit() refs, matching files, or per-file matching-line counts. Respects ignore rules; use gitignore=False or point path into an ignored dependency directory.

    mode selects rg output: lines (default), files (-l), count (-c). Context only
    applies to lines (max 10). limit counts matching lines or files respectively
    (max 1000); matching output caps at 50 KiB. literal=True searches fixed strings;
    glob filters paths. Search errors raise if there are no matches; otherwise
    results include a warning. No matches without errors returns files=[].
    """
    if mode not in ("lines", "files", "count"):
        raise ValueError("grep mode must be lines, files, or count")
    if type(context) is not int or context < 0:
        raise ValueError("grep context must be a nonnegative integer")
    if type(limit) is not int or limit < 1:
        raise ValueError("grep limit must be a positive integer")
    context, limit = min(context, 10), min(limit, 1000)
    if mode == "lines":
        outputs = ["--json", "--line-number", "--context", str(context)]
    elif mode == "count":
        outputs = ["--count", "--with-filename", "--null"]
    else:
        outputs = ["--files-with-matches", "--null"]
    warnings = []
    with file_search(pattern, path, glob, ignore_case, literal, gitignore, outputs, warnings=warnings) as (child, includes):
        if mode == "lines":
            state = {"matches": 0, "limit_reached": False}
            result = _ctx._session.grep(hits(child, includes, state, context, limit))
            result["limit_reached"] = state["limit_reached"]
            result["truncated"] = result["truncated"] or result["limit_reached"]
            matched = bool(state["matches"])
        else:
            result = summarize_search(child, includes, limit, mode == "count")
            matched = bool(result["files"])
    if warnings:
        diagnostic = "; ".join(dict.fromkeys(line for problem in warnings for line in problem.splitlines()))
        if not matched:
            raise RuntimeError(f"grep: {diagnostic}")
        result["warning"] = diagnostic
    return result
