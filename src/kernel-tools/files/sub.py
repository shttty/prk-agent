from typing import Optional
from prk_tool import tool
from .file_state import _ctx
from .file_types import SubResult
from .search.open_file_search import file_search
from .search.read_search_hits import hits


@tool
def sub(old: str, new: str, path: str = ".", *, pattern: Optional[str] = None,
        glob: Optional[str] = None, ignore_case: bool = False, gitignore: bool = True,
        dry_run: bool = False) -> SubResult:
    """Replace single-line literal old (no newline; use edit() refs for multi-line blocks) with new in lines selected by rg pattern (default: literal old); no match returns files=[]; dry_run=True previews.

    glob, ignore_case and gitignore affect line selection only. Every exact old
    on selected lines is replaced; selected lines without old are counted and skipped.
    All files preflight before writing; a native failure stops without rollback.
    """
    def matching_lines():
        with file_search(old if pattern is None else pattern, path, glob, ignore_case,
                         pattern is None, gitignore, ["--json", "--line-number"]) as (child, includes):
            yield from hits(child, includes)

    return _ctx._session.replace(matching_lines(), old, new, dry_run=dry_run)
