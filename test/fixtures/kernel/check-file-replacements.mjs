export const replacementChecks = String.raw`from pathlib import Path
from tempfile import TemporaryDirectory
from prk_tools.hashline import HashlineError

with TemporaryDirectory() as root:
    folder = Path(root)
    a, b, c = (str(folder / name) for name in ("first-edit.txt", "blocked-edit.txt", "later-edit.txt"))
    original = b"\xef\xbb\xbfprefix old old suffix\r\nline without a match\r\nEOF old!"
    Path(a).write_bytes(original)
    head = str(read(a)).split("│", 1)[0]
    no_match = sub("absent", "new", a, pattern="without a match")
    assert not no_match["files"] and no_match["skipped_lines"] == 1
    assert "No replacements" in str(no_match)
    assert Path(a).read_bytes() == original
    exact = sub("old", "new", a, pattern="old|without a match")
    assert exact["files"][0]["replacements"] == 3 and exact["skipped_lines"] == 1
    assert any(part["text"] == "file hook:edit" for part in exact["files"][0]["tool_content"])
    assert Path(a).read_bytes() == original.replace(b"old", b"new")
    new_head = next(row["ref"] for row in exact["files"][0]["diff"]
                    if row["number"] == 1 and row["kind"] == "+")
    if new_head != head:
        rejected(lambda: edit(a, [(head, "wrong")]), "Reference hash", ValueError)

    for path in (b, c):
        Path(path).write_bytes(b"key=old\n")
    a_ref = read(a)
    a_ref = str(a_ref).split("│", 1)[0]
    b_ref, c_ref = [str(read(path)).split("│", 1)[0] for path in (b, c)]
    huge = "x" * (1024 * 1024)
    rejected(lambda: edit({a: [(a_ref, "P new new suffix")], b: [(b_ref, huge)]}), "exceeds 1 MiB", ValueError)
    assert Path(a).read_bytes() == original.replace(b"old", b"new")
    assert Path(b).read_bytes() == b"key=old\n"
    big_result = "x" * (132 * 1024)
    rejected(lambda: edit({a: [(a_ref, "P new new suffix")], b: [(b_ref, big_result)]}), "256 KiB", ValueError)
    assert Path(a).read_bytes() == original.replace(b"old", b"new")
    assert Path(b).read_bytes() == b"key=old\n"
    try:
        edit({a: [(a_ref, "P new new suffix")], b: [(b_ref, "key=new")], c: [(c_ref, "key=new")]})
    except HashlineError as error:
        assert "blocked edit fixture" in str(error), str(error)
        assert f"Written: {[a]!r}" in str(error), str(error)
        assert f"Not attempted (unwritten): {[c]!r}" in str(error), str(error)
        assert repr(b) in str(error) and "unconfirmed" in str(error), str(error)
        assert error.completed[0]["diff"]
    else:
        raise AssertionError("native edit was not blocked")
    assert Path(a).read_bytes().startswith(b"\xef\xbb\xbfP new")
    assert Path(b).read_bytes() == Path(c).read_bytes() == b"key=old\n"

    empty = folder / "empty-line.txt"
    empty.write_bytes(b"old\r\nnext")
    sub("old", "", str(empty))
    assert empty.read_bytes() == b"\r\nnext"

    corpus = folder / "corpus"
    corpus.mkdir()
    short, long = corpus / "a.txt", corpus / "b.txt"
    short_bytes = b"".join(f"{i}: old_*\n".encode() for i in range(105))
    long_bytes = b"X" * (51 * 1024) + b" old_* tail"
    short.write_bytes(short_bytes)
    long.write_bytes(long_bytes)
    (corpus / "binary.txt").write_bytes(b"old_*\n\x00keep")
    (corpus / "ignored.txt").write_bytes(b"old_*\n")
    write(str(corpus / ".ignore"), "ignored.txt\n")
    assert not (folder / ".git").exists()

    preview = sub("old_*", "NEW", str(corpus), glob="*.txt", dry_run=True)
    assert {row["path"]: row["replacements"] for row in preview["files"]} == {str(short): 105, str(long): 1}
    assert short.read_bytes() == short_bytes and long.read_bytes() == long_bytes
    assert preview["omitted_diff_rows"] >= 2 and len(str(preview).encode("utf-8")) <= 50 * 1024
    preview_ref = next(row["ref"] for file in preview["files"] if file["path"] == str(short)
                       for row in file["diff"] if row["kind"] == "+")
    rejected(lambda: edit(str(short), preview_ref, "wrong"), "No displayed references", ValueError)
    actual = sub("old_*", "NEW", str(corpus), pattern=r"old_\*", glob="*.txt")
    assert {row["path"]: row["replacements"] for row in actual["files"]} == {str(short): 105, str(long): 1}
    assert short.read_bytes() == short_bytes.replace(b"old_*", b"NEW")
    assert long.read_bytes() == long_bytes.replace(b"old_*", b"NEW")
    assert (corpus / "binary.txt").read_bytes() == b"old_*\n\x00keep"
    assert (corpus / "ignored.txt").read_bytes() == b"old_*\n"
print("FILE_REPLACEMENTS_OK")`;
