import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";

for (const remote of [false, true]) {
  test(`pkill on a ${remote ? "remote" : "local"} Python kernel`, async (t) => {
    const f = await gatewayFixture(t, { remote, config: { session: { workerTools: "code" } } });
    await f.stageArtifacts();
    const cell = async (id, code) => {
      const receipt = await f.send(id, `TOOL ${JSON.stringify({ name: "kernel_code", args: { code } })}`);
      assert.equal((await f.complete(id, receipt)).status, "completed");
      const result = f.state(id).messages.findLast((message) => message.role === "toolResult");
      const output = text(result);
      assert.equal(result.isError, false, output);
      return output;
    };
    const siblingId = await f.create("Sibling kernel");
    const identity = await cell(siblingId, 'import os; print(f"IDENTITY {os.getpid()} {os.getppid()}")');
    const peer = /^IDENTITY (\d+) (\d+)$/m.exec(identity);
    assert(peer, identity);
    const [, siblingPid, siblingParent] = peer;
    const localAncestor = remote ? "" : `, ${process.pid}: "kernel ancestor"`;
    const code = String.raw`
import os, re, signal, subprocess, sys
from pathlib import Path

assert ${siblingPid} != os.getpid()
assert ${siblingParent} == os.getppid(), "the two session kernels must share a pi-env parent"
protected = {os.getpid(): "kernel", os.getppid(): "kernel ancestor", ${siblingPid}: "pi-env child"${localAncestor}}
for pid, reason in protected.items():
    with raw_io():
        argv = Path(f"/proc/{pid}/cmdline").read_bytes().removesuffix(b"\0").replace(b"\0", b" ").decode("utf-8", "replace")
    matches = {row["pid"]: row for row in pkill(re.escape(argv) + r"\Z", dry_run=True)}
    assert matches[pid] == {"pid": pid, "cmdline": argv, "status": "skipped", "reason": reason}, matches

marker = "prk-test-${randomUUID()}"
children = [subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)", marker + str(i)]) for i in range(3)]
try:
    pattern = marker + r"[12]$"
    preview = pkill(pattern, signal="USR1", dry_run=True)
    assert {row["pid"] for row in preview} == {p.pid for p in children[1:]}, preview
    assert all(row["status"] == "dry_run" and row["reason"] is None for row in preview), preview
    assert all(p.poll() is None for p in children)
    assert pkill(marker + "-absent$") == []
    sent = pkill(pattern)
    assert {row["pid"] for row in sent} == {p.pid for p in children[1:]}, sent
    assert all(row["status"] == "sent" and row["reason"] is None for row in sent), sent
    assert all(p.wait(timeout=5) == -signal.SIGTERM for p in children[1:])
    assert children[0].poll() is None
    pkill(marker + r"0$", signal="SIGKILL")
    assert children[0].wait(timeout=5) == -signal.SIGKILL
finally:
    for p in children:
        if p.poll() is None:
            p.kill()
        p.wait(timeout=5)
print("PKILL_OK")
preview`;
    const output = await cell(await f.create(), code);
    assert.match(output, /^PKILL_OK$/m);
    assert.match(output, /^\d+  \[dry_run\]  '.* prk-test-[\w-]+'$/m);
  });
}
