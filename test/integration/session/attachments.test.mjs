import assert from "node:assert/strict";
import { access, readFile, stat } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { formatAttachmentReferences } from "../../../shared/attachment-references/format-attachment-references.ts";

const gone = async (path) => assert.rejects(access(path), { code: "ENOENT" }, `${path} should be deleted`);

test("an uploaded attachment reaches the model as a path; fork links it and purge frees it by link count", async (t) => {
  const inputs = [];
  const f = await gatewayFixture(t, { web: true, answer(context) {
    inputs.push(context.messages.at(-1));
    return fauxAssistantMessage("Seen.");
  } });
  await f.stageArtifacts();
  const source = await f.create();
  const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAEElEQVR4AQEFAPr/AP8AAP8FAAH/+lyI0QAAAABJRU5ErkJggg==", "base64");
  const uploaded = await fetch(`${f.url}/api/sessions/${source}/files/upload?${new URLSearchParams({ target: f.target, attachment: "shot one.png" })}`, {
    method: "POST", headers: { Origin: f.url, "Content-Type": "application/octet-stream" }, body: bytes });
  assert.equal(uploaded.status, 200, uploaded.ok ? undefined : await uploaded.text());
  const { path } = await uploaded.json();
  const uploads = join(f.root, "uploads");
  const uploadId = basename(dirname(path));
  assert.equal(path, join(uploads, "files", uploadId, "shot one.png"));
  assert((await readFile(path)).equals(bytes));
  const link = (sessionId) => join(uploads, "sessions", sessionId, uploadId);
  assert.equal((await stat(link(source))).ino, (await stat(path)).ino);
  assert.equal((await stat(path)).nlink, 2);

  const message = formatAttachmentReferences("Look at this", [path]);
  assert.equal((await f.complete(source, await f.send(source, message))).status, "completed");
  const input = inputs.at(-1);
  assert.equal(text(input), message);
  assert(!input.content.some(({ type }) => type === "image"), "the model gets the path, not the image");

  const page = await f.request("historyPage", { sessionId: source, through: (await f.request("state", { sessionId: source })).historyThrough });
  const fork = await f.request("nativeAction", { sessionId: source, requestId: crypto.randomUUID(), action: "fork-reply", args: { entryId: page.messageEntryIds.at(-1) } });
  assert.equal(fork.status, "completed", JSON.stringify(fork));
  const branch = fork.data.session.sessionId;
  assert.equal((await stat(link(branch))).ino, (await stat(path)).ino);
  assert.equal((await stat(path)).nlink, 3);

  const purge = async (sessionId) => {
    assert.deepEqual(await f.request("archiveSession", { sessionId, confirm: true }), { ok: true });
    assert.deepEqual(await f.request("purgeArchive", { group: sessionId, confirm: true }), { ok: true });
  };
  await purge(source);
  await gone(join(uploads, "sessions", source));
  assert((await readFile(path)).equals(bytes), "the fork still references the file");
  assert.equal((await stat(path)).nlink, 2);
  await purge(branch);
  await gone(join(uploads, "sessions", branch));
  await gone(dirname(path));
});
