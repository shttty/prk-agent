import os as _trace_os


def _open_writes(mode, flags):
    return (isinstance(mode, str) and any(char in mode for char in "wax+")) or (
        isinstance(flags, int) and flags & (
            _trace_os.O_WRONLY | _trace_os.O_RDWR | _trace_os.O_CREAT | _trace_os.O_TRUNC | _trace_os.O_APPEND))
