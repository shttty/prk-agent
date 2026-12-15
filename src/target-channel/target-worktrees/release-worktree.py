def release_worktree(command):
    root = worktree_root(command["sessionId"])
    if not os.path.exists(root):
        return {"outcome": "gone"}
    delivered = command.get("delivered")
    if delivered:
        with tempfile.TemporaryDirectory(prefix="prk-release-") as directory:
            patch = create_worktree_patch({"worktreeRoot": root, "baseCommit": delivered["baseCommit"],
                                           "path": os.path.join(directory, "current.patch")})
            if not patch or not filecmp.cmp(patch["path"], delivered["path"], shallow=False):
                return {"outcome": "retained", "reason": "worktree differs from delivered patch"}
        worktree_git(root, "worktree", "remove", "--force", root)
    else:
        if worktree_git(root, "status", "--porcelain", "--untracked-files=normal"):
            return {"outcome": "retained", "reason": "uncommitted changes"}
        branch = worktree_git(root, "rev-parse", "--symbolic-full-name", "HEAD").strip()
        refs = worktree_git(root, "for-each-ref", "--contains=HEAD", "--format=%(refname)",
                            "refs/heads", "refs/tags", "refs/remotes")
        if not any(ref != branch for ref in refs.splitlines()):
            return {"outcome": "retained", "reason": "HEAD not reachable from another ref"}
        worktree_git(root, "worktree", "remove", root)
    return {"outcome": "removed"}
