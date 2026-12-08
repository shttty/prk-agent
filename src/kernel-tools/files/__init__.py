"""Kernel file tools; only displayed references authorize edits in this module instance."""
from .file_config import DEFAULT_CONFIG
from .file_state import _ctx
from .assemble_files import assemble_files as _assemble_files

_assemble_files(_ctx)

from .read import read
from .edit import edit
from .sub import sub
from .write import write
from .grep import grep
from .invalidate_refs import invalidate_refs

__all__ = ["read", "edit", "sub", "write", "grep"]
