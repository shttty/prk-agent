import ctypes
import json
import os
import signal
import sys

# The daemon owns this PTY session leader; only the shell receives parent-death HUP.
nonce, *argv = sys.argv[1:]
configured = argv[0] == "--shell"
if configured:
    launch = json.loads(argv[1])
    shells = launch["shells"]
    choice = next((i for i, shell in enumerate(shells) if os.path.isfile(shell) and os.access(shell, os.X_OK)), len(shells))
    selected = shells[choice] if choice < len(shells) else launch["builtin"][0]
    for skipped in shells[:choice]:
        os.write(1, f"prk: {skipped} unavailable; using {selected}\n".encode())
    kind = os.path.basename(selected)
    startup_error = None
    if choice == len(shells):
        argv = launch["builtin"]
    elif kind == "bash":
        argv = launch["bashCommands"][choice]
    else:
        argv = [selected]
        for key in launch["unset"]:
            os.environ.pop(key, None)
        os.environ.update(launch["env"])
        if kind == "zsh":
            directory = launch.get("zshIntegration")
            if not directory:
                startup_error = "Ghostty zsh integration is unavailable; wake or reload the instance to deploy it."
            else:
                os.environ["GHOSTTY_SHELL_FEATURES"] = ""
                if "ZDOTDIR" in os.environ:
                    os.environ["GHOSTTY_ZSH_ZDOTDIR"] = os.environ["ZDOTDIR"]
                else:
                    os.environ.pop("GHOSTTY_ZSH_ZDOTDIR", None)
                os.environ["ZDOTDIR"] = directory
parent = os.getpid()
ready_read, ready_write = os.pipe()
go_read, go_write = os.pipe()
child = os.fork()
if child == 0:
    os.close(ready_read)
    os.close(go_write)
    signal.signal(signal.SIGHUP, signal.SIG_DFL)
    if sys.platform == "linux":
        libc = ctypes.CDLL(None, use_errno=True)
        if libc.prctl(1, signal.SIGHUP, 0, 0, 0) != 0:
            raise OSError(ctypes.get_errno(), "PR_SET_PDEATHSIG failed")
        if os.getppid() != parent:
            os.kill(os.getpid(), signal.SIGHUP)
    os.setpgid(0, 0)
    os.write(ready_write, b"R")
    if not configured:
        os.close(ready_write)
    if os.read(go_read, 1) != b"G":
        os._exit(1)
    os.close(go_read)
    if configured:
        # The ready pipe is close-on-exec: EOF means the requested path was executed, not merely that fork succeeded.
        if startup_error is None:
            try:
                os.execv(argv[0], argv)
            except OSError as error:
                startup_error = error.strerror
        os.write(ready_write, startup_error.encode("utf-8", "replace")[:512])
        os._exit(127)
    os.execvp(argv[0], argv)
os.close(ready_write)
os.close(go_read)
if os.read(ready_read, 1) != b"R":
    os.waitpid(child, 0)
    raise RuntimeError("shell failed before PTY handoff")
signal.signal(signal.SIGTTOU, signal.SIG_IGN)
os.tcsetpgrp(0, child)
mode = "linux-pdeathsig" if sys.platform == "linux" else "normal-close-only"
record = f"\x1b]777;prk;{nonce};".encode()
identity = f"{parent};{child};{mode}".encode()
if not configured:
    os.write(1, record + identity + b"\x07")
os.write(go_write, b"G")
os.close(go_write)
if configured:
    error = os.read(ready_read, 512)
    if error:
        os.waitpid(child, 0)
        os.write(1, record + f"error;{choice};".encode() + error + b"\x07")
        sys.exit(127)
    os.write(1, record + identity + b"\x07")
os.close(ready_read)
_, status = os.waitpid(child, 0)
code = os.waitstatus_to_exitcode(status)
sys.exit(code if code >= 0 else 128 - code)
