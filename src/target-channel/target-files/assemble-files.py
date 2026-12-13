from types import SimpleNamespace


def create(emit):
    return SimpleNamespace(handle=handle, mutate=mutate)
