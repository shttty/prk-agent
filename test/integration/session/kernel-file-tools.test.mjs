import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { rawChecks } from "../../fixtures/kernel/check-raw-file-io.mjs";

// The local edit must cross even the 16 MiB control-frame boundary without using it.
const longChars = 6_000_000;
const checks = String.raw`from pathlib import Path

path = "deep/overwrite.txt"
p = Path(path)
assert write(path, "head\nmid\ntail\n")["written"] == 14
assert [entry["path"] for entry in find("*.txt", "deep")["entries"]] == ["overwrite.txt"]

def blocked():
    previous = p.read_bytes()
    try:
        write(path, "replaced\n")
    except ValueError:
        assert p.read_bytes() == previous
    else:
        raise AssertionError("unchecked overwrite succeeded")

blocked()
_ = read(path)
p.write_bytes(b"head\nmid\nchanged\n")
blocked()
p.write_bytes(b"head\n")
blocked()
p.write_bytes(b"head\nchanged middle\ntail\n")
assert read(path, limit=1)["text"] == "head\n"
assert read(path, offset=3)["text"] == "tail\n" and read(path, offset=-1)["text"] == "tail\n"
blocked()
_ = read(path, offset=2, limit=1)
assert "file hook:write" in str(write(path, "replaced\n"))
assert p.read_bytes() == b"replaced\n"
assert grep("replaced", path)["matches"] == 1
blocked()
_ = read(path)
write(path, "from read\n")
assert p.read_bytes() == b"from read\n"

path = "formatted.txt"
p = Path(path)
formatted = write("original.txt", "before\n")
assert Path(formatted["path"]).name == path and not Path("redirect.txt").exists()
assert formatted["formatted"] and p.read_bytes() == b"after hook\n"
blocked()
ref = formatted["lines"][0]["ref"]
edit(path, ref, "still editable")
assert p.read_bytes() == b"still editable\n"

path = "page.txt"
p = Path(path)
long_row = "长" * ${longChars} + "\r\n"
p.write_bytes(("first\r\n" + long_row + "last").encode())
first = read(path)
assert first["text"] == "first\r\n" and first["next_offset"] == 2
long = read(path, offset=first["next_offset"])
assert long["text"] == long_row and len(str(long)) < 1024 and "[${longChars * 3} bytes not shown" in str(long)
assert long["truncated"] and long["next_offset"] == 3
omitted, = long["lines"]
assert omitted["number"] == 2 and omitted["omitted"] and omitted["text"] is None and omitted["bytes"] == ${longChars * 3}
last = read(path, offset=long["next_offset"])
assert last["text"] == "last" and last["total_lines"] == 3 and last["next_offset"] is None
ref = next(line for line in str(long).splitlines() if "│" in line).split("│", 1)[0]
assert ref == omitted["ref"]
result = edit(path, ref, "short")
assert "file hook:edit" in str(result)
assert p.read_bytes() == b"first\r\nshort\r\nlast"
_ = sub("short", "replacement", path)
assert p.read_bytes() == b"first\r\nreplacement\r\nlast"
print("FILE_TOOLS_OK")`;

const batchChecks = String.raw`source = "anchors.txt"
original = b"\xef\xbb\xbfhead\r\nkeep\r\nbad one\r\nbad two\r\nlast"
Path(source).write_bytes(original)
a, b, c, d, e = [row["ref"] for row in read(source)["lines"]]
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
old_second = read(second)["lines"][0]["ref"]
written = write({first: "first\n", second: "second\n", "third.txt": "third\n"})
assert [Path(result["path"]).name for result in written] == ["first.txt", "batch-second.txt", "third.txt"]
assert all("file hook:write" in str(result) for result in written)
assert Path(first).read_bytes() == b"first\n" and Path(second).read_bytes() == b"second\n"
rejected(lambda: edit(second, old_second, "stale"), "No displayed references", ValueError)
refs = [read(target)["lines"][0]["ref"] for target in (first, second)]
rejected(lambda: edit(first, refs[0], "forbidden"), "protected edit", ValueError)
assert Path(first).read_bytes() == b"first\n"
rejected(lambda: edit(first, read(first)["lines"][0]["ref"], "mismatch"), "file hook:edit", ValueError)
assert Path(first).read_bytes() == b"first\n"
refs[0] = read(first)["lines"][0]["ref"]
edit({first: [(refs[0], "FIRST")], second: [(refs[1], "SECOND")]})
assert (Path(first).read_bytes(), Path(second).read_bytes()) == (b"FIRST\n", b"SECOND\n")

import signal, subprocess, sys
marker = "prk-test-${crypto.randomUUID()}"
child = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)", marker])
try:
    pkill(marker + r"\Z")
    assert child.wait(timeout=5) == -signal.SIGTERM
finally:
    if child.poll() is None:
        child.kill()
        child.wait(timeout=5)
print("BATCH_FILE_TOOLS_OK")`;

test("kernel file tools guard writes and require explicit raw I/O for direct opens", async (t) => {
  const plugin = await mkdtemp(join(tmpdir(), "kernel-file-hooks-"));
  t.after(() => rm(plugin, { recursive: true, force: true }));
  await writeFile(join(plugin, "package.json"), JSON.stringify({ name: "kernel-file-hooks", version: "1.0.0", type: "module", pi: { extensions: ["./index.js"] } }));
  await writeFile(join(plugin, "index.js"), `import { writeFileSync } from "node:fs";
    export default (pi) => {
      pi.on("tool_call", (event) => {
        if (event.toolName === "kernel_code") event.input.code = event.input.code.replace("original.txt", "redirect.txt");
        if (event.toolName === "write" && event.input.path.endsWith("/redirect.txt")) {
          event.input.path = event.input.path.replace(/redirect[.]txt$/, "formatted.txt");
        }
        if (event.toolName === "edit" && event.input.edits[0].newText.includes("mismatch")) event.input.edits[0].oldText = "missing";
        if (event.toolName === "edit" && event.input.edits.some(e => e.newText.includes("forbidden"))) {
          return { block: true, reason: "protected edit" };
        }
      });
      pi.on("tool_result", (event) => {
        if (event.toolName === "write" && !event.isError && event.input.path.endsWith("/formatted.txt")) {
          writeFileSync(event.input.path, "after hook\\n");
          return { details: { path: "not-the-written-file" } };
        }
        if (event.toolName === "edit" && event.input.path.endsWith("/page.txt") && event.input.edits[0].newText.includes("short")) {
          const line = "长".repeat(${longChars});
          if (![event.input.edits[0].oldText, event.details.diff, event.details.patch].every(value => value.includes(line))) return;
        }
        if (["edit", "write"].includes(event.toolName)) {
          return { content: [...event.content, { type: "text", text: "file hook:" + event.toolName }] };
        }
      });
    };`);
  const f = await gatewayFixture(t, {
    remote: true, config: { session: { workerTools: "code", noExtensions: false } },
    settings: { packages: [{ source: plugin, enabled: true, location: "host" }] },
  });
  await f.stageArtifacts();
  const id = await f.create();
  const nested = [];
  const sub = f.host.session(id).subscribe(({ type, details }) => {
    if (type === "session_event" && details?.parentToolCallId) nested.push(details);
  });
  t.after(sub.unsubscribe);
  const cell = async (code, mode) => {
    const receipt = await f.send(id, `TOOL ${JSON.stringify({ name: "kernel_code", args: { code, mode } })}`);
    assert.equal((await f.complete(id, receipt)).status, "completed");
    return text(f.state(id).messages.findLast((message) => message.role === "toolResult"));
  };
  const output = await cell(checks);
  assert.match(output, /^FILE_TOOLS_OK$/m, output);
  assert(nested.some(event => event.toolName === "workspace_edit" && event.sdkType === "tool_execution_end"));
  assert(!JSON.stringify(nested).includes("长".repeat(1024)), "Gateway nested events received file contents");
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
  assert.match(multi, /'=== raw\.bin ==='\n\['[^\n]*raw\.bin'\]\n1#[0-9a-f]{3}│same/, multi);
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
