import os
import pathlib
import sys

_PATHLIB_FILE = pathlib.__file__
_PATHLIB_DIR = os.path.dirname(_PATHLIB_FILE) + os.sep


def _is_cell_frame(frame):
    if frame is None:
        return False
    filename = frame.f_code.co_filename
    return filename.startswith("<PRK cell ") and filename.endswith(">")


def _is_pathlib_frame(frame):
    if frame is None:
        return False
    filename = frame.f_code.co_filename
    return filename == _PATHLIB_FILE or filename.startswith(_PATHLIB_DIR)


def _cell_direct_open(frame):
    if _is_cell_frame(frame):
        return True
    if not _is_pathlib_frame(frame) or frame.f_code.co_name != "open":
        return False
    caller = frame.f_back
    if _is_cell_frame(caller):
        return True
    return (_is_pathlib_frame(caller)
            and caller.f_code.co_name in ("read_text", "write_text")
            and _is_cell_frame(caller.f_back))


def audit_cell_open(allow_open, event, args):
    if event != "open":
        return
    if not _cell_direct_open(sys._getframe(1)):
        return
    if allow_open is None:
        raise PermissionError('Direct open() is unavailable in isolated cells; use the default thread mode.')
    if not allow_open(*args):
        raise PermissionError('Use read/edit/write for files; for direct data or binary I/O use `with raw_io():`.')
