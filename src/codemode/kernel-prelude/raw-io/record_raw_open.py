def _record_raw_open(path, mode, flags):
    writing = _open_writes(mode, flags)
    if writing:
        invalidate = getattr(_sys.modules.get("prk_tools.files"), "invalidate_refs", None)
        if invalidate is not None:
            # The audit event omits dir_fd on os.open(). A relative target is ambiguous.
            if isinstance(path, int):
                invalidate(f"/proc/self/fd/{path}")
            elif mode is None and not _os.path.isabs(path):
                invalidate(None)
            else:
                invalidate(path)
    _trace_publish(_trace, "raw_io", "write" if writing else "read", (path, mode if mode is not None else flags))
