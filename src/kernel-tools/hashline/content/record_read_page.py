def record_read_page(ctx, path, version, first, last, total, span):
    previous_version, ranges, previous_total, pages = ctx.read_coverage.get(path, (None, (), None, None))
    if previous_version != version:
        ranges, previous_total, pages = (), None, {}
    merged = []
    for start, end in sorted([*ranges, (first, last)]):
        if merged and start <= merged[-1][1] + 1:
            merged[-1] = (merged[-1][0], max(merged[-1][1], end))
        else:
            merged.append((start, end))
    start, size, digest = span
    pages[start, size] = digest
    ctx.read_coverage[path] = (version, merged, total if total is not None else previous_total, pages)
