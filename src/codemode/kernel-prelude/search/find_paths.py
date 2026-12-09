import heapq as _find_heapq
import stat as _find_stat
from datetime import datetime as _find_datetime, timezone as _find_timezone
from typing import Literal as _Literal, Optional as _Optional, TypedDict as _TypedDict

class FindEntry(_TypedDict):
    path: str
    kind: _Literal["file", "dir", "symlink"]
    size: int
    mtime: float

class FindResult(_TypedDict):
    entries: list[FindEntry]
    truncated: bool
    limit_reached: bool
    output_limited: bool


def find(pattern: str, path: str = ".", hidden: bool = False, gitignore: bool = True, limit: int = 100, *,
         include_dirs: bool = False, max_depth: _Optional[int] = None, modified_after: _Optional[float] = None,
         sort: _Literal["name", "mtime", "size"] = "name", reverse: bool = False) -> FindResult:
    """Find paths by glob pattern (fd glob, not regex; *.py, src/**/*.ts); entry paths are relative to path, with kind, byte size and mtime; up to 1000 entries / 50KB.

    Uses case-sensitive fd globs: *.py matches basenames at any depth; patterns with
    / match relative to path (src/*.py is shallow; src/**/*.py also descends).
    Hidden paths are skipped unless hidden=True or the pattern starts with a dot.
    Ignored paths are skipped by default; fd honors .fdignore too.
    The root and .git are excluded. Directories require include_dirs=True. Symlinks
    are listed with their own metadata, never followed. max_depth=1 lists direct children.
    Direct children including hidden and ignored items: find("*", path="some-dir", hidden=True, gitignore=False, include_dirs=True, max_depth=1).

    Each entry has a relative path, kind, size in bytes, and mtime in Unix seconds.
    modified_after is a UTC Unix timestamp: fd matches strictly newer entries.
    Sort by path components, newest mtime, or largest size; ties use path order.
    reverse flips the entire order. Bare find(...) displays one entry per line.
    Truncation is marked; no matches is entries=[]. Requires the deployed fd tool.
    """
    if type(limit) is not int or limit < 1:
        raise ValueError("find limit must be a positive integer")
    if max_depth is not None and (type(max_depth) is not int or max_depth < 0):
        raise ValueError("find max_depth must be a non-negative integer")
    if sort not in ("name", "mtime", "size"):
        raise ValueError("find sort must be name, mtime, or size")
    timestamp = _find_timestamp(modified_after) if modified_after is not None else None
    limit = min(limit, 1000)
    root = _Path(path).resolve(strict=True)
    if not root.is_dir():
        raise NotADirectoryError(str(root))

    command = [_helper_functions["tool_bin"]("fd"), "--glob", "--case-sensitive", "--print0", "--exclude", ".git",
               "--show-errors", "--type", "file", "--type", "symlink"]
    if include_dirs:
        command.extend(["--type", "directory"])
    if hidden or pattern.startswith("."):
        command.append("--hidden")
    if not gitignore:
        command.append("--no-ignore")
    if max_depth is not None:
        command.append(f"--max-depth={max_depth}")
    if timestamp is not None:
        command.append(f"--changed-after={timestamp}")
    if "/" in pattern:
        command.append("--full-path")
        # fd matches absolute paths; quote the literal search root in the glob.
        prefix = _re.sub(r"([\\*?{}\[\]])", r"\\\1", root.as_posix().rstrip("/"))
        pattern = f"{prefix}/{pattern.removeprefix('./').removeprefix('/')}"

    def order(match):
        raw, entry = match
        return (0 if sort == "name" else -entry[sort], raw.split(b"/"))

    select = _find_heapq.nlargest if reverse else _find_heapq.nsmallest
    with _find_scan([*command, "--", pattern], root) as paths:
        entries = select(limit + 1, _find_entries(paths, root), key=order)

    result = _FindResult(entries=[], truncated=False, limit_reached=False, output_limited=False)
    size = 0
    for _, entry in entries:
        if len(result["entries"]) == limit:
            result["limit_reached"] = result["truncated"] = True
            break
        size += len((_find_result_row(entry) + "\n").encode("utf-8"))
        if size > 50 * 1024 - 256:
            result["output_limited"] = result["truncated"] = True
            break
        result["entries"].append(entry)
    return result


def _find_timestamp(value):
    if type(value) not in (int, float):
        raise ValueError("find modified_after must be finite Unix seconds")
    try:
        numerator, denominator = value.as_integer_ratio()
        # fd's @timestamp accepts only whole seconds; RFC 3339 carries nanoseconds.
        # Round down: fd's strict comparison is against discrete nanosecond timestamps.
        seconds, nanos = divmod(numerator * 1_000_000_000 // denominator, 1_000_000_000)
        time = _find_datetime.fromtimestamp(seconds, _find_timezone.utc)
    except (OverflowError, ValueError, OSError) as error:
        raise ValueError("find modified_after must be finite Unix seconds in UTC years 0001–9999") from error
    return f"{time.isoformat(timespec='seconds').removesuffix('+00:00')}.{nanos:09d}Z"


def _find_entries(paths, root):
    for raw in paths:
        # fd appends "/" to directory paths.
        raw = raw.removeprefix(b"./").removesuffix(b"/")
        path = _os.fsdecode(raw)
        info = _os.lstat(root / path)
        mode = info.st_mode
        if _find_stat.S_ISLNK(mode):
            kind = "symlink"
        elif _find_stat.S_ISDIR(mode):
            kind = "dir"
        elif _find_stat.S_ISREG(mode):
            kind = "file"
        else:
            raise RuntimeError(f"find: entry type changed while scanning {path!r}")
        yield raw, {"path": path, "kind": kind, "size": info.st_size, "mtime": info.st_mtime}
