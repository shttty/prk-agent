import subprocess
import tempfile
from contextlib import contextmanager


@contextmanager
def search_output(command, *, warnings=None):
    with tempfile.TemporaryFile() as errors:
        child = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=errors)
        assert child.stdout is not None
        try:
            yield child
        finally:
            stopped = child.poll() is None
            if stopped:
                child.kill()
            child.stdout.close()
            child.wait()
            errors.seek(0)
            diagnostic = errors.read(4096).decode("utf-8", "replace").strip()
            if diagnostic or (child.returncode not in (0, 1) and not stopped):
                if warnings is None:
                    raise RuntimeError(f"grep: rg exited {child.returncode}: {diagnostic}")
                warnings.append(diagnostic or f"rg exited {child.returncode}")
