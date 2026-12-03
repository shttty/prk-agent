from prk_tool import host, tool
from .file_state import _ctx
from .file_types import WriteResult

@tool
def write(path: str, content: str) -> WriteResult:
    """Write a whole file; overwriting requires a read() or grep() in this kernel whose shown lines still match.

    Creates missing parent directories. Native write hooks run and old refs are
    cleared. Use edit() for partial changes.
    """
    host.trace("write", path)
    return _ctx._session.write(path, content)
