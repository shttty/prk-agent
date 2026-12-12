import asyncio
import inspect


async def _await_value(value):
    return await value if inspect.isawaitable(value) else value


def _evaluation_steps(ctx, steps):
    cell = current_cell(ctx)
    cell.print_hint = False
    for kind, code in steps:
        if kind != "print":
            yield kind, code
            continue
        # Earlier statements can rebind print; arguments can rebind it after the callable is loaded.
        scope = ctx.namespace.get("__builtins__")
        fallback = dict.get(scope, "print") if isinstance(scope, dict) else None
        builtin = ctx.namespace.get("print", fallback) is ctx.repl_print
        yield "eval", code
        if builtin:
            cell.print_hint = True


async def evaluate_async_cell(ctx, steps):
    for kind, code in _evaluation_steps(ctx, steps):
        value = await _await_value(eval(code, ctx.namespace))
        if kind == "eval" and value is not None:
            display_value(ctx, value)


async def _await_worker_value(ctx, cell, value):
    with own_private_task(ctx, cell):
        return await value


def evaluate_cell(ctx, cell, steps):
    """Run synchronous code outside a running loop, awaiting results as needed."""
    def evaluate(code):
        value = evaluate_worker_code(ctx, cell, code)
        if inspect.isawaitable(value):
            return asyncio.run(_await_worker_value(ctx, cell, value))
        return value

    for kind, code in _evaluation_steps(ctx, steps):
        value = evaluate(code)
        if kind == "eval" and value is not None:
            display_value(ctx, value)
