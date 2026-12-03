import os
import stat
from ..assemble_error import HashlineError
from .scan_page import _scan


def verify_write_snapshot(path, shown):
    try:
        metadata = os.stat(path)
    except FileNotFoundError:
        return
    if not stat.S_ISREG(metadata.st_mode):
        raise ValueError(f"A regular file is required: {path}")
    if not shown:
        raise HashlineError("Read the existing file in this kernel before overwriting it")
    remaining = iter(sorted(shown))
    needed = next(remaining)
    message = "Previously displayed lines changed; read the file again before overwriting it"
    try:
        with open(path, "rb") as stream:
            for number, digest, _, _, _, _ in _scan(stream, path, needed):
                if number != needed:
                    continue
                if digest != shown[needed]:
                    break
                needed = next(remaining, None)
                if needed is None:
                    return
    except ValueError as error:
        raise HashlineError(message) from error
    raise HashlineError(message)
