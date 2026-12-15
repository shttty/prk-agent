def worktree_root(session_id):
    if not re.fullmatch(r"[a-zA-Z0-9-]{1,128}", session_id):
        raise ValueError("Invalid sessionId")
    return os.path.join(os.path.expanduser("~"), ".cache", "prk-worktrees", session_id)
