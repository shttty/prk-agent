from types import SimpleNamespace


def assemble_diff(references, path):
    return SimpleNamespace(references=references, path=path, rows=[], size=0)
