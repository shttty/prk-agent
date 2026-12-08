from typing import Optional, Union
from prk_tool import tool
from .file_state import _ctx
from .file_types import EditBatchResult, EditResult

_MISSING = object()


@tool
def edit(path: Union[str, dict[str, list[tuple[str, str]]]],
         target: Optional[Union[str, list[tuple[str, str]]]] = None,
         text: str = _MISSING) -> Union[EditResult, EditBatchResult]:
    """Edit displayed refs: edit(path, ref, text), edit(path, [(ref, text), ...]), or edit({path: [(ref, text), ...]}). Use sub() for literal replacements.

    Targets: N#hhh or N#hhh..M#hhh replace (empty text deletes); before:N#hhh
    or after:N#hhh insert. Copy refs from read() or grep(); range endpoints
    are inclusive and every replaced line must still match.
    Batch preflight is all-or-nothing; later native failures stop without undoing writes.
    BOM/CRLF and EOF newline state are preserved. Native requests cap at 1 MiB,
    results at 256 KiB; there is no cooperative file lock.
    """
    if text is _MISSING:
        return _ctx._session.edit(path, target)
    return _ctx._session.edit(path, target, text)
