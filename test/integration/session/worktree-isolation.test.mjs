import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { TARGET_MODULE_SOURCES } from "../../../src/target-channel/deployment-source/assemble-runtime-source.ts";

const python = process.env.PI_TEST_PYTHON || "python3";

function runWorktreeModule(commands, home) {
  const script = `${TARGET_MODULE_SOURCES.worktrees}\nimport json, sys\nmod = create(None)\nresults = []\nfor cmd in json.loads(sys.argv[1]):\n    try:\n        results.append({"ok": True, "result": mod.handle(cmd)})\n    except Exception as exc:\n        results.append({"ok": False, "error": str(exc)})\nprint(json.dumps(results))\n`;
  const out = execFileSync(python, ["-c", script, JSON.stringify(commands)], {
    env: { ...process.env, HOME: home },
    encoding: "utf8",
  });
  return JSON.parse(out);
}

function initRepo(dir) {
  execFileSync("git", ["init", "-q"], { cwd: dir });
  execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: dir });
  execFileSync("git", ["config", "user.name", "Test"], { cwd: dir });
  execFileSync("git", ["commit", "--allow-empty", "-q", "-m", "init"], { cwd: dir });
}

test("create_worktree copies .prk/worktree.toml paths and patch succeeds despite concurrent parent edits", async (t) => {
  const scratch = await mkdtemp(join(tmpdir(), "prk-wt-test-"));
  const home = join(scratch, "home");
  const repo = join(scratch, "repo");
  await mkdir(home, { recursive: true });
  await mkdir(join(repo, ".prk"), { recursive: true });
  await mkdir(join(repo, "deps", "pkg"), { recursive: true });
  t.after(() => rm(scratch, { recursive: true, force: true }));

  initRepo(repo);
  await writeFile(join(repo, ".gitignore"), "deps/\n");
  await writeFile(join(repo, ".prk", "worktree.toml"), 'copy = ["deps/pkg", "missing/dir"]\n');
  await writeFile(join(repo, "tracked.txt"), "base\n");
  await writeFile(join(repo, "deps", "pkg", "marker.txt"), "copied-dep\n");
  execFileSync("git", ["add", ".gitignore", ".prk/worktree.toml", "tracked.txt"], { cwd: repo });
  execFileSync("git", ["commit", "-q", "-m", "seed"], { cwd: repo });

  const [created] = runWorktreeModule([
    { id: 1, mod: "worktrees", op: "create", cwd: repo, sessionId: "child-1" },
  ], home);
  assert.equal(created.ok, true, created.error);
  assert.equal(Object.hasOwn(created.result, "parentState"), false);
  assert.equal(await readFile(join(created.result.worktreeRoot, "deps", "pkg", "marker.txt"), "utf8"), "copied-dep\n");

  // Mutate the parent checkout concurrently (both tracked and untracked) while child works.
  await writeFile(join(repo, "tracked.txt"), "parent-changed\n");
  await writeFile(join(repo, "parent-only.txt"), "new-file\n");
  await writeFile(join(created.result.worktreeRoot, "child-file.txt"), "from-child\n");

  const patchPath = join(scratch, "child-1.patch");
  const [patched, removed] = runWorktreeModule([
    { id: 2, mod: "worktrees", op: "patch", repoRoot: created.result.repoRoot, worktreeRoot: created.result.worktreeRoot, baseCommit: created.result.baseCommit, path: patchPath },
    { id: 3, mod: "worktrees", op: "release", sessionId: "child-1", baseCommit: created.result.baseCommit, delivered: { path: patchPath } },
  ], home);
  assert.equal(patched.ok, true, patched.error);
  assert.equal(patched.result.path, patchPath);
  assert.match(await readFile(patchPath, "utf8"), /child-file\.txt/);
  assert.equal(removed.ok, true, removed.error);
});

test("create_worktree rejects invalid or escaping .prk/worktree.toml copy paths and cleans up", async (t) => {
  const scratch = await mkdtemp(join(tmpdir(), "prk-wt-bad-"));
  const home = join(scratch, "home");
  const repo = join(scratch, "repo");
  await mkdir(home, { recursive: true });
  await mkdir(join(repo, ".prk"), { recursive: true });
  t.after(() => rm(scratch, { recursive: true, force: true }));

  initRepo(repo);
  await writeFile(join(repo, ".prk", "worktree.toml"), 'copy = ["../escape"]\n');
  execFileSync("git", ["add", ".prk/worktree.toml"], { cwd: repo });
  execFileSync("git", ["commit", "-q", "-m", "bad-config"], { cwd: repo });

  const [failed] = runWorktreeModule([
    { id: 1, mod: "worktrees", op: "create", cwd: repo, sessionId: "child-bad" },
  ], home);
  assert.equal(existsSync(join(home, ".cache", "prk-worktrees", "child-bad")), false);
  assert.equal(failed.ok, false);
  assert.match(failed.error, /Invalid \.prk\/worktree\.toml copy path/);
});
