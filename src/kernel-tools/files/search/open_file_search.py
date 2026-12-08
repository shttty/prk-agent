from contextlib import ExitStack, contextmanager
from pathlib import Path
from prk_tool import host
from .open_search_output import search_output
from .select_allowed_path import allowed_paths


@contextmanager
def file_search(pattern, path, glob_filter, ignore_case, literal, gitignore, output, *, warnings=None):
    path = Path(path).resolve(strict=True)
    command = [host.tool_bin("rg"), "--no-config", "--threads=1", "--color=never", "--encoding=utf-8", "--crlf"]
    respect_glob_ignore = gitignore and glob_filter is not None and path.is_dir()
    if respect_glob_ignore:
        command.append("--sort=path")
    if not gitignore:
        command.append("--no-ignore")
    if ignore_case:
        command.append("--ignore-case")
    if literal:
        command.append("--fixed-strings")
    host.trace("read", path)

    with ExitStack() as stack:
        includes = lambda _: True
        if respect_glob_ignore:
            # rg's positive --glob overrides ignore rules; intersect its sorted streams.
            allowed = stack.enter_context(search_output(
                [*command[:2], "--sort=path", "--files", "--null", "--", str(path)], warnings=warnings))
            includes = allowed_paths(allowed)
        if glob_filter is not None:
            command.extend(["--glob", glob_filter])
        child = stack.enter_context(search_output([*command, *output, "--", pattern, str(path)], warnings=warnings))
        yield child, includes
