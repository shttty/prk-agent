from typing import Union
from prk_tool import host, tool
from .file_state import _ctx
from .file_types import EditResult

_MISSING = object()

@tool
def edit(path: str, target: Union[str, list[tuple[str, str]]], text: str = _MISSING) -> EditResult:
    """Use edit(path, target, text) or edit(path, [(target, text), ...]). Targets: N#hhh or N#hhh..M#hhh replace (empty text deletes); before:N#hhh or after:N#hhh insert.

    Copy refs from read() or grep(); range endpoints are inclusive. Every replaced
    line must have been shown and still match. A nonempty batch of disjoint edits
    goes through native edit hooks together. Diff '+' and context refs are live.
    BOM/CRLF and EOF newline state are preserved. Requests cap at 1 MiB; there is
    no cooperative file lock.
    """
    host.trace("write", path)
    if text is _MISSING:
        return _ctx._session.edit(path, target)
    return _ctx._session.edit(path, target, text)
