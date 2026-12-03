"""Best-effort operation trace: audit events describe attempts, not successful mutations."""
import os as _trace_os


def _trace_record(ctx, event, args):
    if (getattr(ctx.local, "busy", False) or (event != "open" and event not in ctx._operations)
            or _trace_cell(ctx) is None):
        return
    ctx.local.busy = True
    try:
        if event == "open" and isinstance(args[0], int):
            return  # subprocess pipes and other integer-fd opens are not file paths.
        if event in ctx._path_events:
            paths = args[:2] if event == "os.rename" else args[:1]
            for value in paths:
                if not isinstance(value, (str, bytes, _trace_os.PathLike)):
                    continue
                path = _trace_os.path.realpath(_trace_os.fsdecode(value))
                if any(path == prefix or path.startswith(prefix + _trace_os.sep) for prefix in ctx.prefixes):
                    return
        if event == "open":
            mode, flags = args[1:3]
            operation = "write" if _open_writes(mode, flags) else "read"
        else:
            operation = ctx._operations[event]
        _trace_publish(ctx, event, operation, args)
    except Exception:
        pass  # Trace formatting/transport must not turn an observed operation into a failure.
    finally:
        ctx.local.busy = False
