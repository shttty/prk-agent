import assert from "node:assert/strict";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";

/** Single-level @ reference listing (no false truncation from huge subdirs), ~ expansion, and reference-read/send. */
export async function verifyReferences(f, base, sessionId) {
  const headers = { Origin: f.url, "Content-Type": "application/json" };
  let seq = 0;
  const native = (action, path) => fetch(`${f.url}/api/sessions/${sessionId}/native`, {
    method: "POST", headers,
    body: JSON.stringify({ requestId: `ref-${++seq}`, action, args: { target: f.target, sessionId, path } }),
  });

  const dir = join(f.cwd, "refdir");
  const huge = join(dir, "huge");
  await mkdir(join(dir, "zdir"), { recursive: true });
  await mkdir(huge, { recursive: true });
  await Promise.all([
    writeFile(join(dir, "alpha.txt"), "alpha body\n"),
    writeFile(join(dir, "zeta.txt"), "zeta body\n"),
    writeFile(join(dir, "note.ipynb"), '{"cells":[]}\n'),
    writeFile(join(dir, ".hidden"), "secret\n"),
    symlink("missing-target", join(dir, "broken")),
    symlink("zdir", join(dir, "dirlink")),
    symlink("alpha.txt", join(dir, "filelink")),
    ...Array.from({ length: 1050 }, (_, i) => writeFile(join(huge, `item-${String(i).padStart(4, "0")}.txt`), "")),
  ]);

  const topRes = await native("reference-candidates", "refdir/");
  assert.equal(topRes.status, 200, topRes.ok ? undefined : await topRes.text());
  const top = (await topRes.json()).data;
  assert.equal(top.truncated, false);
  assert.deepEqual(top.candidates.map(({ name, navigable, selectable }) => ({ name, navigable, selectable })), [
    { name: "dirlink", navigable: true, selectable: false },
    { name: "huge", navigable: true, selectable: false },
    { name: "zdir", navigable: true, selectable: false },
    { name: "alpha.txt", navigable: false, selectable: true },
    { name: "broken", navigable: false, selectable: false },
    { name: "filelink", navigable: false, selectable: true },
    { name: "note.ipynb", navigable: false, selectable: true },
    { name: "zeta.txt", navigable: false, selectable: true },
  ]);

  const hiddenRes = await native("reference-candidates", "refdir/.");
  assert.equal(hiddenRes.status, 200);
  assert.deepEqual((await hiddenRes.json()).data.candidates.map((c) => c.name), [".hidden"]);

  const hugeAllRes = await native("reference-candidates", "refdir/huge/");
  assert.equal(hugeAllRes.status, 200);
  const hugeAll = (await hugeAllRes.json()).data;
  assert.equal(hugeAll.truncated, true);
  assert(hugeAll.candidates.length > 0 && hugeAll.candidates.length <= 1000);

  const hugeMatchRes = await native("reference-candidates", "refdir/huge/item-1049");
  assert.equal(hugeMatchRes.status, 200);
  const hugeMatch = (await hugeMatchRes.json()).data;
  assert.equal(hugeMatch.truncated, false);
  assert.deepEqual(hugeMatch.candidates.map((c) => c.name), ["item-1049.txt"]);

  const homeList = await (await fetch(`${base}/list`, { method: "POST", headers, body: JSON.stringify({ target: f.target, path: "~" }) })).json();
  const homeRoot = homeList.path;
  const tildeRes = await native("reference-candidates", "~");
  const tildeSlashRes = await native("reference-candidates", "~/");
  assert.equal(tildeRes.status, 200, tildeRes.ok ? undefined : await tildeRes.text());
  assert.equal(tildeSlashRes.status, 200, tildeSlashRes.ok ? undefined : await tildeSlashRes.text());
  const tilde = (await tildeRes.json()).data;
  const tildeSlash = (await tildeSlashRes.json()).data;
  assert.deepEqual(tilde, tildeSlash);
  const homePrefix = homeRoot === "/" ? "/" : `${homeRoot}/`;
  for (const c of tilde.candidates) assert(c.path.startsWith(homePrefix), `${c.path} under ${homePrefix}`);
  const viaHome = await native("reference-candidates", `~/${relative(homeRoot, dir)}/`);
  assert.equal(viaHome.status, 200, viaHome.ok ? undefined : await viaHome.text());
  assert.deepEqual((await viaHome.json()).data, top);

  const alphaPath = join(dir, "alpha.txt");
  const readRes = await native("reference-read", alphaPath);
  assert.equal(readRes.status, 200, readRes.ok ? undefined : await readRes.text());
  assert.deepEqual((await readRes.json()).data, { path: alphaPath, type: "text/plain", content: "alpha body\n" });

  const badRead = await native("reference-read", "~/../x");
  assert.equal(badRead.status, 400);

  const blank = await fetch(`${f.url}/api/sessions/${sessionId}/send`, {
    method: "POST", headers, body: JSON.stringify({ requestId: `ref-send-${++seq}`, message: " \t", references: [] }),
  });
  assert.equal(blank.status, 400);
  assert.equal((await blank.json()).code, "INVALID_REQUEST");

  const sendRes = await fetch(`${f.url}/api/sessions/${sessionId}/send`, {
    method: "POST", headers,
    body: JSON.stringify({
      requestId: `ref-send-${++seq}`,
      message: "inspect @refdir/alpha.txt",
      mode: "plain",
      references: [{ type: "target-file", source: "session-target", target: f.target, sessionId, path: alphaPath, name: "refdir/alpha.txt" }],
    }),
  });
  assert.equal(sendRes.status, 200, sendRes.ok ? undefined : await sendRes.text());
  const sent = await sendRes.json();
  assert.equal(sent.accepted, true, JSON.stringify(sent));
}
