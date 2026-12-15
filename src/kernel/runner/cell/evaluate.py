import asyncio
import inspect


async def _await_value(value):
    return await value if inspect.isawaitable(value) else value


async def evaluate_async_cell(ctx, steps):
    for kind, code in steps:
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

    for kind, code in steps:
        value = evaluate(code)
        if kind == "eval" and value is not None:
            display_value(ctx, value)
