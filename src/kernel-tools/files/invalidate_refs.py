import os
from .file_state import _ctx


def invalidate_refs(path):
    _ctx._session.invalidate_refs(None if path is None else os.fsdecode(path))
