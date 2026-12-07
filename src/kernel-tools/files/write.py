from typing import Union
from prk_tool import tool
from .file_state import _ctx
from .file_types import WriteResult

_MISSING = object()

@tool
def write(path: Union[str, dict[str, str]], content: str = _MISSING) -> Union[WriteResult, list[WriteResult]]:
    """Use write(path, content) or write({path: content, ...}); a nonempty batch returns results in input order. Validate every file before writing; overwrites require a matching read() or grep() in this kernel.

    Creates missing parent directories. Each native write runs its own hooks and
    clears old refs. A later hook or I/O failure does not undo earlier writes.
    Use edit() for partial changes.
    """
    if content is _MISSING:
        return _ctx._session.write(path)
    return _ctx._session.write(path, content)
