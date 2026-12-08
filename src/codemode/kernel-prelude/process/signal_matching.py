import signal as _signal
from typing import Literal as _Literal, Optional as _Optional, TypedDict as _TypedDict


class PkillMatch(_TypedDict):
    pid: int
    cmdline: str
    status: _Literal["sent", "skipped", "dry_run", "failed"]
    reason: _Optional[str]


def pkill(pattern: str, *, signal: str = "TERM", dry_run: bool = False) -> list[PkillMatch]:
    """Signal matching command lines, skipping this kernel, its ancestors and siblings.

    The pattern is a nonempty Python regex. Siblings are the other direct
    children of the pi-env parent; this kernel's own descendants can match.
    dry_run only lists matches. Signal names accept TERM or SIGTERM form.
    A sent signal is not an exit confirmation.
    """
    if not pattern:
        raise ValueError("pkill requires a nonempty pattern")
    matches_command = _re.compile(pattern).search
    name = signal.upper().removeprefix("SIG")
    try:
        number = _signal.Signals["SIG" + name]
    except KeyError:
        raise ValueError(f"Unknown signal: {signal!r}") from None
    proc = _Path("/proc")
    parent_pid = _os.getppid()
    protected = _pkill_protected_pids(proc, parent_pid)
    matches = _PkillResult()
    for pid in sorted(int(entry.name) for entry in proc.iterdir() if entry.name.isdecimal()):
        try:
            raw = (proc / str(pid) / "cmdline").read_bytes()
        except (FileNotFoundError, ProcessLookupError, PermissionError):
            continue  # No readable command line to match.
        if not raw:
            continue
        cmdline = raw.removesuffix(b"\0").replace(b"\0", b" ").decode("utf-8", "replace")
        if not matches_command(cmdline):
            continue
        reason = protected.get(pid)
        match = PkillMatch(pid=pid, cmdline=cmdline, status="skipped" if reason else "dry_run", reason=reason)
        if reason is None:
            try:
                if _pkill_parent_pid(proc, pid) == parent_pid:
                    match.update(status="skipped", reason="pi-env child")
                elif not dry_run:
                    _os.kill(pid, number)
                    match["status"] = "sent"
            except OSError as error:
                match.update(status="failed", reason=error.strerror)
        matches.append(match)
    return matches


def _pkill_protected_pids(proc, parent_pid):
    protected = {_os.getpid(): "kernel"}
    pid = parent_pid
    while pid > 0:
        protected[pid] = "kernel ancestor"
        try:
            pid = _pkill_parent_pid(proc, pid)
        except (FileNotFoundError, ProcessLookupError):
            break  # Parent exited while walking the chain.
    return protected


def _pkill_parent_pid(proc, pid):
    stat = (proc / str(pid) / "stat").read_bytes()
    # /proc/PID/stat wraps comm in parentheses; comm itself may contain ')'.
    return int(stat.rsplit(b")", 1)[1].split()[1])


class _PkillResult(list):
    def __repr__(self):
        if not self:
            return "No matching processes."
        lines = []
        for match in self:
            command = match["cmdline"]
            shown = repr(command if len(command) <= 240 else command[:240] + "…")
            status = match["status"]
            if match["reason"] is not None:
                status += ": " + match["reason"]
            lines.append(f"{match['pid']}  [{status}]  {shown}")
        return "\n".join(lines)
