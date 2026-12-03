from typing import Union
from prk_tool import host, tool
from .file_state import _ctx
from .file_types import EditResult, InsertEdit, ReplaceEdit

@tool
def edit(path: str, operations: list[Union[ReplaceEdit, InsertEdit]]) -> EditResult:
    """Edit displayed N#hhh refs from print(read(path)) or grep().

    Replace: {'op':'replace','start':ref,'end':ref,'text':'new lines'} (inclusive;
    empty text deletes). Insert: {'op':'insert','ref':ref,'where':'before'|'after',
    'text':'new lines'}. Every replaced line must have been shown and still match.
    Disjoint operations go through native edit hooks together. print(result) shows
    the post-hook diff: '+' and context refs are live. BOM/CRLF and EOF newline
    state are preserved. Requests cap at 1 MiB; there is no cooperative file lock.
    """
    host.trace("write", path)
    return _ctx._session.edit(path, operations)
