from .references.resolve_path import _path


def invalidate_refs(ctx, path):
    if path is None:
        ctx.shown.clear()
        ctx.read_paths.clear()
    else:
        path = _path(path)
        ctx.shown.pop(path, None)
        ctx.read_paths.discard(path)
