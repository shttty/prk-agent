"""Typed shapes of what read/edit/write/grep return; the stubs shown to the model render these."""
from typing import Annotated, Any, Literal, Optional, TypedDict, Union


class _ReadLineBase(TypedDict):
    number: int
    ref: Annotated[str, "N#hhh: use in edit() target anchors"]
    text: Annotated[Optional[str], "None when the line is too long to show; its ref still edits the whole line"]
    omitted: bool


class ReadLine(_ReadLineBase, total=False):
    bytes: Annotated[int, "size of an omitted line"]


class _ReadResultBase(TypedDict):
    path: str
    total_lines: Annotated[Optional[int], "None until a scan reaches the end of the file"]
    truncated: bool
    next_offset: Annotated[Optional[int], "line number to pass as offset for the next page; None at the end"]
    tool_content: list[dict[str, Any]]


class ReadResult(_ReadResultBase, total=False):
    text: Annotated[str, "original page text; present for text files only"]
    lines: Annotated[list[ReadLine], "display rows with editable refs; present for text files only"]
    mime_type: Annotated[str, "images only; the image is attached to the cell output"]
    size_bytes: Annotated[int, "images only"]


class _DiffLineBase(TypedDict):
    number: int
    ref: Annotated[str, "N#hhh: '+' and ' ' refs are current, '-' refs are old"]
    text: Optional[str]
    omitted: bool
    kind: Literal["-", "+", " "]


class DiffLine(_DiffLineBase, total=False):
    bytes: int


class EditResult(TypedDict):
    path: str
    diff: list[DiffLine]
    truncated: bool
    tool_content: list[dict[str, Any]]
    formatted: Annotated[bool, "a target-side formatter changed the written bytes"]


    omitted_diff_rows: int

class EditBatchResult(TypedDict):
    files: list[EditResult]
    omitted_diff_rows: int

class SubFileResult(EditResult):
    dry_run: bool
    replacements: Annotated[int, "literal occurrences in the plan"]

class SubResult(TypedDict):
    files: list[SubFileResult]
    omitted_diff_rows: int
    dry_run: bool
    skipped_lines: Annotated[int, "selected lines without exact old"]

class _WriteResultBase(TypedDict):
    path: str
    written: Annotated[int, "characters written"]
    tool_content: list[dict[str, Any]]


class WriteResult(_WriteResultBase, total=False):
    formatted: bool
    lines: Annotated[list[ReadLine], "only when formatted: the file as it is now"]


class GrepLine(TypedDict):
    number: int
    ref: Annotated[str, "N#hhh: editable like a read() ref"]
    text: str
    omitted: bool
    match: bool
    truncated: bool
    omitted_chars: int


class GrepFile(TypedDict):
    path: str
    lines: list[GrepLine]


class _GrepDiagnostics(TypedDict, total=False):
    warning: Annotated[str, "rg diagnostic for an incomplete search"]

class GrepResult(_GrepDiagnostics):
    files: Annotated[list[GrepFile], "empty when nothing matched"]
    matches: int
    truncated: bool
    limit_reached: bool
    output_limited: bool

class GrepCount(TypedDict):
    path: str
    count: Annotated[int, "matching lines in this file, not occurrences"]

class GrepSummaryResult(_GrepDiagnostics):
    files: Annotated[Union[list[str], list[GrepCount]], "paths in files mode, per-file counts in count mode"]
    truncated: bool
    limit_reached: bool
    output_limited: bool
