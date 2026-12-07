import assert from "node:assert/strict";
import { chmod, lstat, mkdir, readFile, stat, symlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

/** Non-empty directory recursive delete, symlink safety, protected roots, and error propagation. */
export async function verifyDelete(f, base) {
  const headers = { Origin: f.url, "Content-Type": "application/json" };
  const postDelete = (path) => fetch(`${base}/delete`, { method: "POST", headers, body: JSON.stringify({ target: f.target, path }) });
  const listHome = await fetch(`${base}/list`, { method: "POST", headers, body: JSON.stringify({ target: f.target, path: "~" }) });
  assert.equal(listHome.status, 200);
  const homePath = (await listHome.json()).path;

  // Non-empty directory with nested files and a symlink to an outside directory.
  const outside = join(f.cwd, "delete-outside");
  const keepFile = join(outside, "keep.txt");
  await mkdir(outside, { recursive: true });
  await writeFile(keepFile, "stay\n");

  const nonEmpty = join(f.cwd, "delete-tree");
  await mkdir(join(nonEmpty, "deep", "inner"), { recursive: true });
  await writeFile(join(nonEmpty, "top.txt"), "top\n");
  await writeFile(join(nonEmpty, "deep", "inner", "leaf.txt"), "leaf\n");
  await symlink(outside, join(nonEmpty, "link-outside"));

  const removedDir = await postDelete(nonEmpty);
  assert.equal(removedDir.status, 200, removedDir.ok ? undefined : await removedDir.text());
  assert.deepEqual(await removedDir.json(), { path: nonEmpty });
  await assert.rejects(stat(nonEmpty), { code: "ENOENT" });
  assert.equal(await readFile(keepFile, "utf8"), "stay\n");

  // Top-level symlink to a non-empty directory deletes only the link, not the target.
  const dirLink = join(f.cwd, "delete-link-to-dir");
  await symlink(outside, dirLink);
  const removedLink = await postDelete(dirLink);
  assert.equal(removedLink.status, 200, removedLink.ok ? undefined : await removedLink.text());
  await assert.rejects(lstat(dirLink), { code: "ENOENT" });
  assert.equal(await readFile(keepFile, "utf8"), "stay\n");

  // Dangling symlink and regular file still delete cleanly.
  const dangling = join(f.cwd, "delete-dangling");
  await symlink(join(f.cwd, "no-such-target"), dangling);
  assert.equal((await postDelete(dangling)).status, 200);
  await assert.rejects(lstat(dangling), { code: "ENOENT" });

  // Symlink pointing to cwd itself may be unlinked without affecting cwd.
  const cwdLink = join(f.cwd, "delete-link-cwd");
  await symlink(f.cwd, cwdLink);
  assert.equal((await postDelete(cwdLink)).status, 200);
  await assert.rejects(lstat(cwdLink), { code: "ENOENT" });
  assert.equal((await stat(f.cwd)).isDirectory(), true);

  // Dangerous roots, target home, session cwd, and their ancestors are refused.
  const blocked = ["/", f.cwd, dirname(f.cwd), homePath];
  if (dirname(homePath) !== "/") blocked.push(dirname(homePath));
  for (const path of new Set(blocked)) {
    const res = await postDelete(path);
    assert.equal(res.status, 400, `${path} should be rejected`);
    assert.equal((await res.json()).code, "INVALID_REQUEST");
  }
  assert.equal((await stat(f.cwd)).isDirectory(), true);

  // Missing path returns NOT_FOUND (force:false).
  const missing = await postDelete(join(f.cwd, "never-existed"));
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).code, "NOT_FOUND");

  // Permission errors propagate rather than being swallowed (skipped if running as root).
  if (typeof process.getuid === "function" && process.getuid() !== 0) {
    const lockedParent = join(f.cwd, "delete-locked");
    const lockedChild = join(lockedParent, "inner");
    const lockedFile = join(lockedChild, "secret.txt");
    await mkdir(lockedChild, { recursive: true });
    await writeFile(lockedFile, "locked\n");
    await chmod(lockedChild, 0o555);
    try {
      const denied = await postDelete(lockedParent);
      assert.equal(denied.status, 503);
      const body = await denied.json();
      assert.equal(body.code, "HOST_ERROR");
      assert.equal(body.details?.reason, "forbidden");
      assert.equal(await readFile(lockedFile, "utf8"), "locked\n");
    } finally {
      await chmod(lockedChild, 0o755);
      await postDelete(lockedParent);
    }
  }
}
