import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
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
edit(path, [{"op": "replace", "start": ref, "end": ref, "text": "still editable"}])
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
result = edit(path, [{"op": "replace", "start": ref, "end": ref, "text": "short"}])
assert "file hook:edit" in str(result)
assert p.read_bytes() == b"first\r\nshort\r\nlast"
print("FILE_TOOLS_OK")`;

test("kernel file tools page original text with live refs and verify snapshots before overwriting", async (t) => {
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
  const receipt = await f.send(id, `TOOL ${JSON.stringify({ name: "kernel_code", args: { code: checks } })}`);
  assert.equal((await f.complete(id, receipt)).status, "completed");
  const output = text(f.state(id).messages.findLast((message) => message.role === "toolResult"));
  assert.match(output, /^FILE_TOOLS_OK$/m, output);
});
