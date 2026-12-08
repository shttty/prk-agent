from typing import Optional, Union
from prk_tool import tool
from .file_state import _ctx
from .file_types import WriteResult

_MISSING = object()

@tool
def write(path: Union[str, dict[str, str]], content: str = _MISSING, *, reason: Optional[str] = None) -> Union[WriteResult, list[WriteResult]]:
    """Use write(path, content) or write({path: content, ...}); overwriting needs every page read first, or reason=... (logged). Use edit() for partial changes.

    A nonempty batch is
    validated before writing and returns results in input order. Missing parent
    directories are created. Each write clears old refs and runs native hooks;
    a later failure does not undo earlier writes.
    """
    if content is _MISSING:
        return _ctx._session.write(path, reason=reason)
    return _ctx._session.write(path, content, reason=reason)
