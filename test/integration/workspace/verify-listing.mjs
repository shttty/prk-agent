import assert from "node:assert/strict";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

/** Listing metadata from the target's stat, `~` expansion, and the error the path bar turns into "open the file". */
export async function verifyListing(f, base) {
  const list = (path) => fetch(`${base}/list`, { method: "POST", headers: { Origin: f.url, "Content-Type": "application/json" }, body: JSON.stringify({ target: f.target, path }) });
  const dir = join(f.cwd, "listing");
  const odd = "line\nbreak\ttab";
  await mkdir(join(dir, "sub"), { recursive: true });
  await writeFile(join(dir, odd), "x", { mode: 0o640 });
  await symlink("missing", join(dir, "dangling"));
  const response = await list(dir);
  assert.equal(response.status, 200, response.ok ? undefined : await response.text());
  const { entries } = await response.json();
  const file = entries.find((entry) => entry.name === odd);
  assert.equal(file.permissions, "rw-r-----");
  assert.equal(typeof file.owner, "string");
  assert.equal(typeof file.group, "string");
  assert.equal(typeof file.modified, "number");
  assert.equal(entries.find((entry) => entry.name === "sub").permissions.length, 9);
  const dangling = entries.find((entry) => entry.name === "dangling");
  assert.equal(dangling.type, "file");
  assert.equal(dangling.dangling, true);
  const home = await list("~");
  assert.equal(home.status, 200, home.ok ? undefined : await home.text());
  assert.match((await home.json()).path, /^\/(?!.*~)/);
  await writeFile(join(dir, "plain.txt"), "x");
  const notDirectory = await list(join(dir, "plain.txt"));
  const body = await notDirectory.json();
  assert.equal(body.details?.reason, "not-directory", JSON.stringify(body));
  assert.equal((await list("~/../x")).status, 400);
}
