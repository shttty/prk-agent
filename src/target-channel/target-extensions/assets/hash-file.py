def file_sha256(path, progress):
    digest = hashlib.sha256()
    completed = 0
    with open(path, "rb") as source:
        for chunk in iter(lambda: source.read(MAX_CHUNK_BYTES), b""):
            digest.update(chunk)
            completed += len(chunk)
            progress("verify", completed)
    if completed:
        progress("verify", completed, final=True)
    return digest.hexdigest()


