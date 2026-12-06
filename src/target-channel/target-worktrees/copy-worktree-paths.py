def copy_worktree_paths(repo, root):
    config_path = os.path.join(repo, ".prk", "worktree.toml")
    if not os.path.isfile(config_path):
        return
    if tomllib is None:
        raise ValueError(".prk/worktree.toml requires Python 3.11+ (tomllib) on the target.")
    with open(config_path, "rb") as stream:
        try:
            document = tomllib.load(stream)
        except Exception as error:
            raise ValueError(f"Invalid .prk/worktree.toml: {error}") from error
    if not isinstance(document, dict) or any(key != "copy" for key in document):
        raise ValueError("Invalid .prk/worktree.toml: only the 'copy' field is supported.")
    entries = document.get("copy")
    if entries is None:
        return
    if not isinstance(entries, list) or not all(isinstance(item, str) for item in entries):
        raise ValueError("Invalid .prk/worktree.toml: 'copy' must be a list of relative paths.")
    real_repo = os.path.realpath(repo)
    for raw in entries:
        cleaned = raw.strip()
        if not cleaned or "\0" in cleaned or os.path.isabs(cleaned) or cleaned.startswith("~"):
            raise ValueError(f"Invalid .prk/worktree.toml copy path: {raw!r}")
        normalized = os.path.normpath(cleaned)
        parts = normalized.split(os.sep)
        if normalized in (".", "..") or ".." in parts or parts[0] == ".git":
            raise ValueError(f"Invalid .prk/worktree.toml copy path: {raw!r}")
        source = os.path.join(repo, normalized)
        if not os.path.exists(source):
            continue
        real_source = os.path.realpath(source)
        if real_source != real_repo and not real_source.startswith(real_repo + os.sep):
            raise ValueError(f"Worktree copy path escapes repository: {raw!r}")
        destination = os.path.join(root, normalized)
        if os.path.exists(destination):
            continue
        os.makedirs(os.path.dirname(destination), exist_ok=True)
        result = subprocess.run(["cp", "-a", "--reflink=auto", source, destination],
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
        if result.returncode:
            fallback = subprocess.run(["cp", "-a", source, destination],
                                      stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
            if fallback.returncode:
                detail = fallback.stderr.decode("utf-8", "replace")[:1024]
                raise ValueError(f"Failed to copy worktree path {raw!r}: {detail}")
