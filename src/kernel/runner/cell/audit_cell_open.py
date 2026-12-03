import sys


def audit_cell_open(allow_open, event, args):
    if event != "open":
        return
    filename = sys._getframe(1).f_code.co_filename
    if not filename.startswith("<PRK cell ") or not filename.endswith(">"):
        return
    if allow_open is None:
        raise PermissionError('Direct open() is unavailable in isolated cells; use the default thread mode.')
    if not allow_open(*args):
        raise PermissionError('Use read/edit/write for files; for direct data or binary I/O use `with raw_io():`.')
