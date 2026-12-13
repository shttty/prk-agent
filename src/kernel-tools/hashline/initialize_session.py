def __init__(ctx, *, execute, trace=None, align_window=2000):
    if type(align_window) is not int or align_window < 1:
        raise ValueError("align_window must be a positive integer")
    ctx.align_window = align_window
    if not callable(execute):
        raise TypeError("execute must call the owning native file tool")
    ctx.execute = execute
    ctx.trace = trace
    ctx.shown = {}
    ctx.read_coverage = {}
