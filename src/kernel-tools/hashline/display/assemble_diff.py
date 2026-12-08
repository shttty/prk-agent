from types import SimpleNamespace


def assemble_diff(references, path):
    return SimpleNamespace(session=references, path=path, rows=[], size=0, truncated=False)
