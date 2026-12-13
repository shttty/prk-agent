import json
import os
import selectors
import socket
import tempfile
import threading
from contextlib import contextmanager


@contextmanager
def offer_file_arguments(channel, payload):
    if channel != "gateway" or payload.get("result") != "file":
        yield payload
        return
    name, args = payload["name"], payload["args"]
    if name == "read":
        if args.keys() - {"path", "offset", "limit"}:
            raise ValueError("File read accepts only path, offset and limit")
        yield payload
        return

    metadata = {"path": args["path"]}
    if name == "edit":
        metadata["edits"] = len(args["edits"])
    root = os.environ.get("XDG_RUNTIME_DIR") or "/tmp"
    with tempfile.TemporaryDirectory(prefix="prk-", dir=root) as directory, \
            socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as listener:
        path = os.path.abspath(os.path.join(directory, "s"))
        listener.bind(path)
        listener.listen(1)
        listener.setblocking(False)
        stop, wake = socket.socketpair()
        with stop, wake:
            failure = None

            def deliver():
                nonlocal failure
                try:
                    _send_file_arguments(listener, path, stop, args)
                except Exception as error:
                    listener.close()
                    failure = error

            sender = threading.Thread(target=deliver, name="prk-file-arguments")
            sender.start()
            try:
                yield {"name": name, "args": metadata, "result": "file", "socket": path}
            finally:
                # A denied or cancelled callback can have no reader, or one stalled mid-frame.
                wake.shutdown(socket.SHUT_WR)
                sender.join()
            if failure is not None:
                raise failure


def _send_file_arguments(listener, path, stop, args):
    with selectors.DefaultSelector() as selector:
        def wait_until_ready():
            return all(key.fileobj is not stop for key, _ in selector.select())

        selector.register(stop, selectors.EVENT_READ)
        selector.register(listener, selectors.EVENT_READ)
        if not wait_until_ready():
            return
        reader, _ = listener.accept()
        with reader:
            selector.unregister(listener)
            listener.close()
            os.unlink(path)
            reader.setblocking(False)
            selector.register(reader, selectors.EVENT_WRITE)
            pending = memoryview((json.dumps(args, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8"))
            while pending:
                if not wait_until_ready():
                    return
                try:
                    sent = reader.send(pending)
                except BlockingIOError:
                    continue
                if not sent:
                    raise ConnectionError("Workspace file argument reader disconnected")
                pending = pending[sent:]
            del pending
            # Start EOF without a full hangup while the peer may still be processing connect.
            reader.shutdown(socket.SHUT_WR)
            selector.modify(reader, selectors.EVENT_READ)
            wait_until_ready()
