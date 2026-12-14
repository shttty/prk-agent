import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const launcher = new URL("../../../scripts/prk.sh", import.meta.url).pathname;

// A stand-in systemctl that knows prk.target (exit 0) or not (exit 1).
function start(unitKnown) {
  const dir = mkdtempSync(join(tmpdir(), "prk-launcher-"));
  try {
    writeFileSync(join(dir, "systemctl"), `#!/bin/sh\nexit ${unitKnown ? 0 : 1}\n`);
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

test("prk.sh refuses to run in the foreground when prk.target runs the install and points at systemctl", () => {
  const result = start(true);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /systemctl --user start prk\.target/);
});

test("prk.sh without prk.target goes on to its own checks", () => {
  const result = start(false);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /run scripts\/prk\.sh install first/);
});
