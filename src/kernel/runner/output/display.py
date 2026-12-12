import base64
import pprint
import sys


def display_value(ctx, value, raw=False, metadata=None):
    cell = current_cell(ctx)
    if cell is None:
        if raw:
            # Periodic prelude telemetry has generation scope, never last-cell scope.
            generation_mimes = ("application/x-prk-namespace+json", "application/x-prk-memory+json")
            data = {mime: value[mime] for mime in generation_mimes if mime in value}
            if data:
                emit_message(ctx, "display", data=data, metadata=metadata or {})
            if "text/plain" in value:
                emit_stream(ctx, "stdout", value["text/plain"])
        else:
            emit_stream(ctx, "stdout", repr(value))
        return
    shape = {}
    if raw:
        data = value
    else:
        figure_module = sys.modules.get("matplotlib.figure")
        figure_type = getattr(figure_module, "Figure", None)
        if figure_type is not None and isinstance(value, figure_type):
            image = render_figure(value)
        else:
            png = getattr(value, "_repr_png_", None)
            image = png() if callable(png) else None
        if isinstance(image, bytes) and len(image) > ctx.options["maxImageBytes"] - cell.image_bytes:
            emit_message(ctx, "image_omitted")
            return
        data = {"image/png": base64.b64encode(image).decode("ascii")} if isinstance(image, bytes) else {"text/plain": _plain_text(value, shape)}
    if any(mime.startswith("application/x-prk-") for mime in data):
        emit_message(ctx, "display", data=data, metadata=metadata or {})
        return
    for mime, content in data.items():
        if mime.startswith("image/"):
            if mime not in ("image/png", "image/jpeg", "image/gif", "image/webp", "image/bmp"):
                continue
            if len(content) > ((ctx.options["maxImageBytes"] - cell.image_bytes + 2) // 3) * 4:
                emit_message(ctx, "image_omitted")
                continue
            size = len(base64.b64decode(content, validate=True))
            if cell.image_count >= ctx.options["maxImages"] or cell.image_bytes + size > ctx.options["maxImageBytes"]:
                emit_message(ctx, "image_omitted")
                continue
            cell.image_count += 1
            cell.image_bytes += size
            chunk = ctx.options["chunkBytes"]
            for offset in range(0, len(content), chunk):
                emit_message(ctx, "image", imageId=cell.image_count, mimeType=mime,
                             data=content[offset:offset + chunk], final=offset + chunk >= len(content))
        elif mime == "text/plain":
            text = content if not content or content.endswith("\n") else content + "\n"
            emit_stream(ctx, "result", text, cell.id, shape if "kind" in shape else None)
        else:
            emit_message(ctx, "display", data={mime: content}, metadata=metadata or {})


def _plain_text(value, shape):
    """Multi-line text shows as itself; plain containers fold into lines that stay under the long-line cut. Other objects keep their own repr."""
    if isinstance(value, str) and "\n" in value:
        return value
    if type(value) in (dict, list, tuple):
        # Format the exact small snapshot we send. Arbitrary objects only go through pprint.
        try:
            value, tuples = _plain_snapshot(value)
        except (ValueError, RuntimeError):
            pass
        else:
            shape.update(kind="value", value=value)
            if tuples:
                shape["tuple"] = tuples
        return pprint.pformat(value, width=120, sort_dicts=False)
    if type(type(value)) is type and issubclass(type(value), dict):
        methods = vars(type(value))
        render = methods.get("_prk_render")
        if render is not None and render is methods.get("__repr__"):
            text = render(value, shape)
            if "rows" in shape:
                del shape["rows"][256:]
            return text
    return repr(value)


def _plain_snapshot(value):
    left, chars = 128, 4096

    def visit(item, depth, scalar=False):
        nonlocal left, chars
        left -= 1
        if left < 0 or depth > 6:
            raise ValueError
        kind = type(item)
        # JSON numbers cannot preserve 1.0 versus 1 or the sign of -0.0 in the Web view.
        if item is None or kind is bool or (kind is int and item.bit_length() <= 53):
            return item
        if kind is str:
            chars -= len(item)
            if chars < 0:
                raise ValueError
            return item
        if scalar:
            raise ValueError
        if kind is tuple and item and (depth == 0 or (depth == 1 and type(value) is list)):
            return tuple(visit(child, depth + 1, scalar=True) for child in item)
        if kind is list:
            return [visit(child, depth + 1) for child in item]
        if kind is dict and len(item) <= left and all(type(key) is str for key in item):
            return {visit(key, depth + 1): visit(child, depth + 1) for key, child in item.items()}
        raise ValueError

    snapshot = visit(value, 0)
    if type(snapshot) is list and any(type(row) is tuple for row in snapshot):
        if not all(type(row) is tuple and len(row) == len(snapshot[0]) for row in snapshot):
            raise ValueError
        return snapshot, "rows"
    return snapshot, "root" if type(snapshot) is tuple else None
