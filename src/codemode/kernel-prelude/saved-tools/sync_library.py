from typing import Any as _Any


def library_sync() -> list[dict[str, _Any]]:
    """Reload saved tools and return their entries. Call loaded functions directly in the cell.

    Kernels also load saved tools at startup. Reloading refreshes names, signatures, docstrings
    and target import availability.
    """
    tools = _library_apply(_library_call("prk_library_access")["tools"])
    _library_call("prk_library_available", {"tools": list(_library_availability.values())})
    return tools


