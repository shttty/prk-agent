import hashlib
import os
import stat
from ..assemble_error import HashlineError
from .read_version import read_version


def verify_write_snapshot(ctx, path, reason):
    try:
        metadata = os.stat(path)
    except FileNotFoundError:
        return
    if not stat.S_ISREG(metadata.st_mode):
        raise ValueError(f"A regular file is required: {path}")
    if reason is not None:
        return
    hint = "Use edit() for partial changes, or retry with reason=... to replace the whole file."
    coverage = ctx.read_coverage.get(path)
    if coverage is None:
        raise HashlineError(f"Read the existing file in this kernel before overwriting {path}: no read() pages (grep refs don't count). {hint}")
    version, ranges, total, pages = coverage
    changed = f"{path} changed; read the file again from line 1 before overwriting it. {hint}"
    if version != read_version(metadata):
        raise HashlineError(changed)
    first, last = ranges[0]
    through = last if first == 1 else 0
    if through == total:
        if not _matches_pages(path, version, pages):
            ctx.read_coverage.pop(path, None)
            raise HashlineError(changed)
        return
    offset = through + 1
    next_start = first if first > 1 else ranges[1][0] if len(ranges) > 1 else None
    missing = f"lines from {offset}" if next_start is None else f"lines {offset}–{next_start - 1}"
    if next_start == offset + 1:
        missing = f"line {offset}"
    progress = f"read through line {through} of {total if total is not None else 'unknown total'}"
    raise HashlineError(f"Incomplete read before overwriting {path}: {progress}; missing {missing} (read offset={offset}). {hint}")


def _matches_pages(path, version, pages):
    with open(path, "rb") as stream:
        if read_version(os.fstat(stream.fileno())) != version:
            return False
        end = 0
        for (offset, remaining), expected in sorted(pages.items()):
            if offset > end:
                return False
            end = max(end, offset + remaining)
            stream.seek(offset)
            digest = hashlib.sha256()
            while remaining:
                chunk = stream.read(min(remaining, 256 * 1024))
                if not chunk:
                    return False
                digest.update(chunk)
                remaining -= len(chunk)
            if digest.digest() != expected:
                return False
        return end == version[2] and read_version(os.stat(path)) == version
