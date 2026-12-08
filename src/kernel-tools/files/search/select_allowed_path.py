from .read_search_records import search_records


def allowed_paths(stream):
    paths = (path.split(b"/") for path, _ in search_records(stream))
    current = next(paths, None)

    def includes(raw):
        nonlocal current
        key = raw.split(b"/")
        while current is not None and current < key:
            current = next(paths, None)
        return current == key

    return includes
