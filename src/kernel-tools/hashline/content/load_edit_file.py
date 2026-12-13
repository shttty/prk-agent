from ..hashline_limits import _BOM
from .check_encoding import _check_encoding


def _load(stream):
    bom = _BOM if stream.read(len(_BOM)) == _BOM else b""
    stream.seek(len(bom))
    lines = []
    # Binary iteration splits only on LF, preserving CRLF and bare CR.
    for raw in stream:
        _check_encoding(raw)
        lines.append(raw.decode("utf-8"))
    return bom, lines or [""]
