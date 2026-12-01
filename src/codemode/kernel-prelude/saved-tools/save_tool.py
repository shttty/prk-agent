from collections.abc import Callable as _Callable
from typing import Any as _Any, Optional as _Optional


def tool(function: _Optional[_Callable[..., _Any]] = None, *, persist: bool = False, reason: _Optional[str] = None) -> _Any:
    """Preinstalled decorator: @tool(persist=True, reason='future task class') stages a function.

    Name the future task class in reason. Choose a name outside the preinstalled helpers
    and a function without closures; the decorator captures source and signature. Successful
    uses across native sessions can auto-promote a tool; manual promotion belongs to the user.
    The default persist=False returns the function unchanged.
    """
    def decorate(candidate):
        if not persist:
            return candidate
        if not isinstance(reason, str) or not reason.strip():
            raise ValueError("Persisted tools require a nonblank reason describing future tasks that will reuse them.")
        metadata = _library_metadata(candidate)
        metadata["reason"] = reason.strip()
        entry = _library_call("prk_library_save", metadata)["tool"]
        if entry["status"] == "archived":
            return candidate
        _helper_functions["library_sync"]()
        if entry["name"] not in _library_entries:
            raise RuntimeError("Library tool " + entry["name"] + " is disabled, archived or deleted")
        return _library_wrappers[entry["name"]]
    return decorate if function is None else decorate(function)


