export const fileChecks = String.raw`from pathlib import Path

path = "deep/overwrite.txt"
p = Path(path)
assert write(path, "head\nmid\ntail\n")["written"] == 14

def blocked(hint):
    previous = p.read_bytes()
    try:
        write(path, "replaced\n")
    except ValueError as error:
        assert hint in str(error), str(error)
    else:
        raise AssertionError("unchecked overwrite succeeded")
    assert p.read_bytes() == previous

blocked("Read the existing file in this kernel")
assert read(path, limit=1)["text"] == "head\n"
blocked("read through line 1 of unknown total; missing lines from 2")
assert read(path, offset=3)["text"] == "tail\n"
blocked("read through line 1 of 3; missing line 2")
p.write_bytes(b"head\nmid\nchanged\n")
blocked("read the file again")
assert read(path, limit=1)["text"] == "head\n"
assert read(path, offset=3)["text"] == "changed\n"
assert read(path, offset=2, limit=1)["text"] == "mid\n"
assert "file hook:write" in str(write(path, "replaced\nsecond\n"))
assert grep("replaced", path)["matches"] == 1
blocked("grep refs don't count")
read(path, limit=1)
write(path, "generated\n", reason="replace generated fixture")
assert p.read_bytes() == b"generated\n"

path = "formatted.txt"
p = Path(path)
formatted = write(path, "before\n")
assert formatted["formatted"] and p.read_bytes() == b"after hook\n"
blocked("Read the existing file in this kernel")
ref = formatted["lines"][0]["ref"]
edit(path, ref, "still editable")
assert p.read_bytes() == b"still editable\n"

path = "page.txt"
p = Path(path)
long_row = "长" * 19000 + "\r\n"
p.write_bytes(("first\r\n" + long_row + "last").encode())
first = read(path)
assert first["text"] == "first\r\n" and first["next_offset"] == 2
long = read(path, offset=first["next_offset"])
assert long["text"] == long_row and len(str(long)) < 1024 and "[57000 bytes not shown" in str(long)
assert "lines" not in long and long["truncated"] and long["next_offset"] == 3
last = read(path, offset=long["next_offset"])
assert last["text"] == "last" and last["total_lines"] == 3 and last["next_offset"] is None
ref = str(long).split("│", 1)[0]
result = edit(path, ref, "short")
assert "file hook:edit" in str(result)
assert p.read_bytes() == b"first\r\nshort\r\nlast"
print("FILE_TOOLS_OK")`;
