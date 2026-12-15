import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const launcher = new URL("../../../scripts/prk.sh", import.meta.url).pathname;

// A stand-in systemctl whose prk-agent.service is active (exit 0) or not (exit 1).
function start(serviceActive) {
  const dir = mkdtempSync(join(tmpdir(), "prk-launcher-"));
  try {
    writeFileSync(join(dir, "systemctl"), `#!/bin/sh\nexit ${serviceActive ? 0 : 1}\n`);
    chmodSync(join(dir, "systemctl"), 0o755);
    mkdirSync(join(dir, "scripts"));
    const installedLauncher = join(dir, "scripts", "prk.sh");
    copyFileSync(launcher, installedLauncher);
    return spawnSync("bash", [installedLauncher], {
      encoding: "utf8",
      env: { PATH: `${dir}:${process.env.PATH}`, HOME: dir, PRK_HOME: join(dir, "home") },
    });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test("prk.sh refuses a second foreground copy while prk-agent.service runs and points at the unit", () => {
  const result = start(true);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /systemctl --user restart prk-agent/);
});

test("prk.sh without a running prk-agent.service goes on to its own checks", () => {
  const result = start(false);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /run scripts\/prk\.sh install first/);
});
