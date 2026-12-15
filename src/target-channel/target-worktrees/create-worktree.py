def create_worktree(command):
    cwd = command["cwd"]
    try:
        repo = worktree_git(cwd, "rev-parse", "--show-toplevel").decode().strip()
        base = worktree_git(cwd, "rev-parse", "HEAD").decode().strip()
    except ValueError as error:
        raise ValueError("Isolated child requires a git repository with a HEAD commit; pass isolated: false to disable isolation. " + str(error)) from error
    relative = os.path.relpath(os.path.realpath(cwd), repo)
    root = worktree_root(command["sessionId"])
    os.makedirs(os.path.dirname(root), exist_ok=True)
    worktree_git(repo, "worktree", "add", "--detach", root, base)
    try:
        actual_cwd = os.path.normpath(os.path.join(root, relative))
        if not os.path.isdir(actual_cwd):
            raise ValueError("The selected cwd is not present in the HEAD commit; pass isolated: false or commit the directory first.")
        copy_worktree_paths(repo, root)
    except Exception:
        # No session has received this checkout yet; only setup copies can be dirty.
        worktree_git(repo, "worktree", "remove", "--force", root)
        raise
    return {"isolated": True, "repoRoot": repo, "worktreeRoot": root, "baseCommit": base, "cwd": actual_cwd}
