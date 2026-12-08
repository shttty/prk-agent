export const rawChecks = String.raw`import builtins, io, os

def rejected(call, reason, error_type=PermissionError):
    try:
        call()
    except error_type as error:
        assert reason in str(error), str(error)
    else:
        raise AssertionError("operation unexpectedly succeeded")

hint = 'with raw_io():'
raw = Path("raw.bin")
raw.write_bytes(b"same\n")
other = Path("other.txt")
other.write_bytes(b"other\n")
for call in (lambda: builtins.open(raw, "rb"), lambda: io.open(raw, "wb"),
             lambda: os.open("must-not-exist", os.O_WRONLY | os.O_CREAT),
             lambda: raw.open("r"), lambda: raw.read_text(), lambda: raw.write_text("nope")):
    rejected(call, hint)
assert raw.read_bytes() == b"same\n" and not Path("must-not-exist").exists()
with raw_io():
    pass
ref = str(read(str(raw))).split("│", 1)[0]
other_ref = str(read(str(other))).split("│", 1)[0]
with raw_io():
    with raw_io(), io.open(raw, "r+b") as stream:
        assert stream.read() == b"same\n"
        assert other.read_text() == "other\n"
    with builtins.open(raw, "rb") as stream:
        assert stream.read() == b"same\n"
rejected(lambda: open(raw, "rb"), hint)
rejected(lambda: write(str(raw), "changed"), "Read the existing file", ValueError)
rejected(lambda: edit(str(raw), ref, "updated"), "No displayed references", ValueError)
edit(str(other), other_ref, "updated")

# Relative low-level opens may resolve against dir_fd rather than cwd.
raw.parent.joinpath("scope").mkdir()
other_ref = str(read(str(other))).split("│", 1)[0]
try:
    with raw_io():
        directory = os.open("scope", os.O_DIRECTORY)
        try:
            fd = os.open("new.bin", os.O_WRONLY | os.O_CREAT, dir_fd=directory)
            os.close(fd)
        finally:
            os.close(directory)
        raise RuntimeError("exception exits raw_io")
except RuntimeError as error:
    assert str(error) == "exception exits raw_io"
rejected(lambda: open(raw, "rb"), hint)
rejected(lambda: edit(str(other), other_ref, "updated"), "No displayed references", ValueError)
assert Path("scope/new.bin").is_file()
print("RAW_IO_OK")`;
