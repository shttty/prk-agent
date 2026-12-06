def _bash_result_string(ctx):
    parts = []
    stdout = ctx["stdout"]
    stderr = ctx["stderr"]
    if stdout:
        parts.append(stdout.rstrip("\n"))
    if stderr:
        parts.append("[stderr]\n" + stderr.rstrip("\n"))
    if ctx["timed_out"]:
        parts.append(f"[timed out after {ctx['duration_ms']}ms, exit {ctx['exit_code']}]")
    elif ctx["exit_code"] != 0:
        parts.append(f"[exit {ctx['exit_code']}]")
    elif not parts:
        parts.append("[exit 0]")
    return "\n".join(parts)
