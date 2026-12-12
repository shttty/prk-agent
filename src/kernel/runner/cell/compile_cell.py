import __future__
import ast
import inspect


_ALLOW_AWAIT = ast.PyCF_ALLOW_TOP_LEVEL_AWAIT
_FUTURE_FLAGS = sum(getattr(__future__, name).compiler_flag for name in __future__.all_feature_names)


class _ModuleReturnProbe(ast.NodeTransformer):
    changed = False

    def visit_Return(self, node):
        self.changed = True
        value = node.value if node.value is not None else ast.Constant(None)
        if isinstance(value, ast.Constant) and isinstance(value.value, str):
            # A returned string is not a docstring and must not legalize a later future import.
            value = ast.Tuple(elts=[value], ctx=ast.Load())
        return ast.fix_missing_locations(ast.copy_location(ast.Expr(value=value), node))

    def visit_FunctionDef(self, node):
        return node

    visit_AsyncFunctionDef = visit_ClassDef = visit_FunctionDef


def _is_future_docstring(body, index):
    if index != 0 or len(body) < 2:
        return False
    first, second = body[0], body[1]
    return (isinstance(first, ast.Expr)
            and isinstance(first.value, ast.Constant)
            and isinstance(first.value.value, str)
            and isinstance(second, ast.ImportFrom)
            and second.module == "__future__")


def compile_cell(source, filename, explicit_mode, default_mode):
    """Return (mode, steps). Isolated routing never produces runnable code."""
    tree = None
    probe = source
    if explicit_mode == "isolated" or (explicit_mode is None and default_mode == "isolated"):
        tree = compile(source, filename, "exec", flags=_ALLOW_AWAIT | ast.PyCF_ONLY_AST, dont_inherit=True)
        if explicit_mode == "isolated":
            return "isolated", None
        mapper = _ModuleReturnProbe()
        mapper.visit(tree)
        if mapper.changed:
            probe = tree

    whole = compile(probe, filename, "exec", flags=_ALLOW_AWAIT, dont_inherit=True)
    mode = explicit_mode or ("async" if whole.co_flags & inspect.CO_COROUTINE else default_mode)
    if mode == "isolated":
        return mode, None
    if probe is not source:
        # The altered tree only decides routing. Shared modes must validate the original module.
        whole = compile(source, filename, "exec", flags=_ALLOW_AWAIT, dont_inherit=True)
        tree = None

    if tree is None:
        tree = compile(source, filename, "exec", flags=_ALLOW_AWAIT | ast.PyCF_ONLY_AST, dont_inherit=True)
    if not tree.body:
        return mode, [("exec", whole)]

    future_flags = whole.co_flags & _FUTURE_FLAGS
    steps = []
    pending = []

    def flush(first_chunk):
        if not pending:
            return
        flags = _ALLOW_AWAIT if first_chunk else (_ALLOW_AWAIT | future_flags)
        module = ast.Module(body=pending[:], type_ignores=[])
        steps.append(("exec", compile(module, filename, "exec", flags=flags, dont_inherit=True)))
        pending.clear()

    first_chunk = True
    for index, stmt in enumerate(tree.body):
        if isinstance(stmt, ast.Expr) and not _is_future_docstring(tree.body, index):
            flush(first_chunk)
            first_chunk = False
            expr = ast.Expression(stmt.value)
            call = stmt.value
            plain_print = (isinstance(call, ast.Call) and isinstance(call.func, ast.Name) and call.func.id == "print"
                           and len(call.args) == 1 and not isinstance(call.args[0], ast.Starred) and not call.keywords)
            code = compile(expr, filename, "eval", flags=_ALLOW_AWAIT | future_flags, dont_inherit=True)
            steps.append(("print" if plain_print else "eval", code))
        else:
            pending.append(stmt)
    flush(first_chunk)
    return mode, steps
