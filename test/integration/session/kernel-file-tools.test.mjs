import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";

const checks = String.raw`from pathlib import Path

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
assert read(path, offset=3)["text"] == "tail\n"
p.write_bytes(b"head\nmid\nchanged\n")
blocked("read the file again")
p.write_bytes(b"head\n")
blocked("read the file again")
p.write_bytes(b"head\nchanged middle\ntail\n")
assert "file hook:write" in str(write(path, "replaced\n"))
assert p.read_bytes() == b"replaced\n"
blocked("Read the existing file in this kernel")
assert grep("replaced", path)["matches"] == 1
write(path, "from grep\n")
assert p.read_bytes() == b"from grep\n"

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

const batchChecks = String.raw`source = "anchors.txt"
original = b"\xef\xbb\xbfhead\r\nkeep\r\nbad one\r\nbad two\r\nlast"
Path(source).write_bytes(original)
a, b, c, d, e = [line.split("│", 1)[0] for line in str(read(source)).splitlines() if "│" in line]
rejected(lambda: edit(source, [(f"{b}..{d}", "x"), (c, "y")]), "overlap", ValueError)
rejected(lambda: edit(source, [(a, "replace"), ("before: 5#abc", "insert")]), "edit target", ValueError)
rejected(lambda: edit(source, [{"op": "replace", "start": a, "end": a, "text": "old shape"}]), "tuple", ValueError)
assert Path(source).read_bytes() == original

changed = edit(source, [(f"after:{e}", "END"), (f"{c}..{d}", ""), (f"before:{a}", "START"), (a, "HEAD")])
assert "file hook:edit" in str(changed) and not changed["formatted"]
assert Path(source).read_bytes() == b"\xef\xbb\xbfSTART\r\nHEAD\r\nkeep\r\nlast\r\nEND"
end = next(row["ref"] for row in changed["diff"] if row["kind"] == "+" and row["text"] == "END")
edit(source, end, "")
assert Path(source).read_bytes() == b"\xef\xbb\xbfSTART\r\nHEAD\r\nkeep\r\nlast"

first, second = "batch/new/first.txt", "batch-second.txt"
write(second, "old\n")
rejected(lambda: write({}), "nonempty dict", ValueError)
rejected(lambda: write({first: "new\n", second: "new\n"}), "Read the existing file", ValueError)
rejected(lambda: write({first: "new\n", "batch-third.txt": None}), "UTF-8 string", ValueError)
assert not Path("batch").exists() and Path(second).read_bytes() == b"old\n"
old_second = str(read(second)).split("│", 1)[0]
written = write({first: "first\n", second: "second\n", "third.txt": "third\n"})
assert [Path(result["path"]).name for result in written] == ["first.txt", "batch-second.txt", "third.txt"]
assert all("file hook:write" in str(result) for result in written)
assert Path(first).read_bytes() == b"first\n" and Path(second).read_bytes() == b"second\n"
rejected(lambda: edit(second, old_second, "stale"), "No displayed references", ValueError)
print("BATCH_FILE_TOOLS_OK")`;

const rawChecks = String.raw`import builtins, io, os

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

test("kernel file tools guard writes and require explicit raw I/O for direct opens", async (t) => {
  const plugin = await mkdtemp(join(tmpdir(), "kernel-file-hooks-"));
  t.after(() => rm(plugin, { recursive: true, force: true }));
  await writeFile(join(plugin, "package.json"), JSON.stringify({ name: "kernel-file-hooks", version: "1.0.0", type: "module", pi: { extensions: ["./index.js"] } }));
  await writeFile(join(plugin, "index.js"), `import { writeFileSync } from "node:fs";
    export default (pi) => {
      pi.on("tool_result", (event) => {
        if (event.toolName === "write" && !event.isError && event.input.path.endsWith("/formatted.txt")) {
          writeFileSync(event.input.path, "after hook\\n");
        }
        if (["edit", "write"].includes(event.toolName)) {
          return { content: [...event.content, { type: "text", text: "file hook:" + event.toolName }] };
        }
      });
    };`);
  const f = await gatewayFixture(t, {
    remote: true, config: { session: { workerTools: "code", noExtensions: false } },
    settings: { packages: [{ source: plugin, enabled: true, location: "gateway" }] },
  });
  await f.stageArtifacts();
  const id = await f.create();
  const cell = async (code, mode) => {
    const receipt = await f.send(id, `TOOL ${JSON.stringify({ name: "kernel_code", args: { code, mode } })}`);
    assert.equal((await f.complete(id, receipt)).status, "completed");
    return text(f.state(id).messages.findLast((message) => message.role === "toolResult"));
  };
  const output = await cell(checks);
  assert.match(output, /^FILE_TOOLS_OK$/m, output);
  const rawOutput = await cell(rawChecks);
  assert.match(rawOutput, /^RAW_IO_OK$/m, rawOutput);
  const batchOutput = await cell(batchChecks);
  assert.match(batchOutput, /^BATCH_FILE_TOOLS_OK$/m, batchOutput);
  assert.match(await cell(`import asyncio
with raw_io():
    await asyncio.sleep(0)
    with open('raw.bin') as stream:
        assert stream.read() == 'same\\n'
print('ASYNC_RAW_OK')`, "async"), /^ASYNC_RAW_OK$/m);

  const multi = await cell(`hidden = read("other.txt")
"=== raw.bin ==="
read("raw.bin")
bash("printf 'hi\\n'; printf 'warn\\n' >&2; exit 2")
bash("true")`);
  assert.match(multi, /'=== raw\.bin ==='\n1#[0-9a-f]{3}│same/, multi);
  assert.doesNotMatch(multi, /1#[0-9a-f]{3}│updated/, multi);
  assert.match(multi, /^hi\n\[stderr\]\nwarn\n\[exit 2\]\n\[exit 0\]/m, multi);
  const isolated = await cell(`from pathlib import Path
assert 'raw_io' not in globals()
assert Path('raw.bin').read_bytes() == b'same\\n'
open('raw.bin', 'rb')`, "isolated");
  assert.match(isolated, /Direct open\(\) is unavailable in isolated cells; use the default thread mode\./);

  const directory = join(f.root, "sessions");
  const [jsonl] = (await readdir(directory, { recursive: true })).filter((name) => name.endsWith(".jsonl"));
  assert(jsonl, "missing Pi session JSONL");
  const entries = (await readFile(join(directory, jsonl), "utf8")).trimEnd().split("\n").map(JSON.parse);
  assert.equal(entries[0].id, id);
  const traces = entries.flatMap(({ message }) => message?.details?.traces ?? []).filter(({ event }) => event === "raw_io");
  assert.equal(traces.filter(({ operation }) => operation === "enter").length, 5);
  assert(traces.some(({ operation, args }) => operation === "write" && args[0].includes("raw.bin") && args[1] === "'r+'"), JSON.stringify(traces));
  assert(traces.some(({ operation, args }) => operation === "write" && args[0].includes("new.bin") && Number(args[1]) > 0));
  assert(traces.every(({ time }) => /^\d{4}-\d{2}-\d{2}T.*Z$/.test(time)));
});
