def _bash_result_string(ctx, shape=None):
    parts = []
    stdout = ctx["stdout"]
    stderr = ctx["stderr"]
    if stdout:
        parts.append(stdout.rstrip("\n"))
    if stderr:
        parts.append("[stderr]\n" + stderr.rstrip("\n"))
    code, timed_out = ctx["exit_code"], ctx["timed_out"]
    status = None
    if timed_out:
        status = f"[timed out after {ctx['duration_ms']}ms, exit {code}]"
    elif code != 0 or not parts:
        status = f"[exit {code}]"
    if shape is not None:
        shape.update(kind="bash", code=code, timedOut=timed_out)
        if stderr:
            shape["stderr"] = parts[0].count("\n") + 1 if stdout else 0
        if status:
            shape["exit"] = sum(part.count("\n") + 1 for part in parts)
    if status:
        parts.append(status)
    return "\n".join(parts)
