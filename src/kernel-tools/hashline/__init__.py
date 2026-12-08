"""Stdlib-only path-salted line references and caller-owned sparse display state.

References are coordinates, not allocated identities. Explicit anchors need a
returned row; search edits check their own complete rows without publishing them.
"""

from .assemble_error import HashlineError
from .assemble_session import Session

__all__ = ["Session", "HashlineError"]


