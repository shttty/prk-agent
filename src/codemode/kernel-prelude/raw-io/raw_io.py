from contextlib import AbstractContextManager as _AbstractContextManager, contextmanager as _contextmanager


def raw_io() -> _AbstractContextManager[None]:
    """Allow direct open() for data or binary I/O within this block in thread or async cells."""
    @_contextmanager
    def scope():
        cell = _current_cell()
        _trace_publish(_trace, "raw_io", "enter", ())
        cell.raw_io_depth += 1
        try:
            yield
        finally:
            cell.raw_io_depth -= 1

    return scope()
