import sys


def allow_raw_open(ctx, path, mode, flags):
    cell = current_cell(ctx)
    if cell is None or not cell.raw_io_depth:
        return False
    sys.modules["__prk__"]._record_raw_open(path, mode, flags)
    return True
