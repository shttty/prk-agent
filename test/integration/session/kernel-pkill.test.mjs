import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";

for (const remote of [false, true]) {
  test(`pkill on a ${remote ? "remote" : "local"} Python kernel`, async (t) => {
    const f = await gatewayFixture(t, { remote, config: { session: { workerTools: "code" } } });
    await f.stageArtifacts();
    const id = await f.create();
    const code = remote ? 'import os; assert "PRK_LOCAL_GATEWAY_PID" not in os.environ; print("REMOTE_OK")' : String.raw`
import os, re, signal, subprocess, sys
from pathlib import Path

assert os.environ["PRK_LOCAL_GATEWAY_PID"] == "${process.pid}"
protected = {os.getpid(): "kernel", os.getppid(): "kernel ancestor", ${process.pid}: "local Gateway"}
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
print("LOCAL_OK")
preview`;
    const receipt = await f.send(id, `TOOL ${JSON.stringify({ name: "kernel_code", args: { code } })}`);
    assert.equal((await f.complete(id, receipt)).status, "completed");
    const result = f.state(id).messages.findLast((message) => message.role === "toolResult");
    const output = text(result);
    assert.equal(result.isError, false, output);
    assert.match(output, remote ? /^REMOTE_OK$/m : /^LOCAL_OK$/m);
    if (!remote) assert.match(output, /^\d+  \[dry_run\]  '.* prk-test-[\w-]+'$/m);
  });
}
