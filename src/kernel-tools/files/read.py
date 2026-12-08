from typing import Optional
from prk_tool import host, tool
from .file_state import _ctx
from .file_types import ReadResult


@tool
def read(path: str, offset: Optional[int] = None, limit: Optional[int] = None) -> ReadResult:
    """Read text instead of open(); bare read(path) displays N#hhh refs for edit(), result['text'] holds raw text.

    Use result['text'] for the original UTF-8 lines and endings (excluding the BOM).
    Use result['lines'] for the display rows and their editable refs.
    Follow next_offset (1-based) for more. Pages cap at 2000 lines / 50 KiB; a line
    over 50 KiB gets its own page with full text. Long display lines show only a ref;
    its ref still edits the whole line. Images up to 20 MiB attach to the cell.
    Use with raw_io(): for direct data or binary I/O in thread or async cells.
    """
    host.trace("read", path)
    return _ctx._session.read(path, offset=offset, limit=limit)
