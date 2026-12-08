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
    (max 1000); output caps at 50 KiB. literal=True searches fixed strings; glob
    filters paths. No matches returns files=[]; search errors raise.
    """
    if mode not in ("lines", "files", "count"):
        raise ValueError("grep mode must be lines, files, or count")
    if type(context) is not int or context < 0:
        raise ValueError("grep context must be a nonnegative integer")
    if type(limit) is not int or limit < 1:
        raise ValueError("grep limit must be a positive integer")
    context, limit = min(context, 10), min(limit, 1000)
    if mode != "lines":
        outputs = ["--count", "--with-filename"] if mode == "count" else ["--files-with-matches"]
        with file_search(pattern, path, glob, ignore_case, literal, gitignore, [*outputs, "--null"]) as (child, includes):
            return summarize_search(child, includes, limit, mode == "count")
    outputs = ["--json", "--line-number", "--context", str(context)]
    with file_search(pattern, path, glob, ignore_case, literal, gitignore, outputs) as (child, includes):
        state = {"matches": 0, "limit_reached": False}
        result = _ctx._session.grep(hits(child, includes, state, context, limit))
    result["limit_reached"] = state["limit_reached"]
    result["truncated"] = result["truncated"] or result["limit_reached"]
    return result
