import assert from "node:assert/strict";
import { test } from "node:test";
import { initializeStoreContext } from "../../../web/workbench/store/initialize-store-context.ts";
import { sendMessage } from "../../../web/workbench/store/messages/send-message.ts";
import { editLocalMessage } from "../../../web/workbench/store/messages/edit-local-message.ts";
import { resendLocalMessage } from "../../../web/workbench/store/messages/resend-local-message.ts";
import { restoreSession } from "../../../web/workbench/store/drafts/restore-session.ts";
import { currentRunStage } from "../../../web/chat/composer/run-stage/current-run-stage.ts";
import { handleOperationCompletion } from "../../../web/workbench/store/session-stream/handle-operation-completion.ts";
import { setDraft } from "../../../web/workbench/store/drafts/set-draft.ts";

const sessionId = "session-1";
const text = "draft text";
const attachment = { id: "a", name: "image", type: "image/png", size: 4, loaded: 4, path: "/uploads/image.png" };
const reference = { type: "session", source: "conversation", sessionId: "other" };
const accepted = () => Response.json({ accepted: true, operationId: "op" });

globalThis.location = new URL("http://local.invalid/");

function fixture(t, respond) {
  const ctx = initializeStoreContext("/api");
  const calls = [];
  t.mock.method(globalThis, "fetch", async (request) => {
    const kind = new URL(request.url).pathname.split("/").at(-1);
    const payload = await request.json();
    calls.push({ kind, payload });
    return respond(kind, payload);
  });
  ctx.state = { ...ctx.state, selectedSessionId: sessionId, draft: text,
    attachments: [attachment], references: [reference],
    session: { ...ctx.state.session, connection: "connected", streamId: "process:host" },
  };
  return { ctx, calls };
}

test("known refusal keeps a failed bubble; retry sends a new ID and preserves untouched composer input", async (t) => {
  const refused = Promise.withResolvers();
  let attempts = 0;
  const { ctx, calls } = fixture(t, () => attempts++ === 0 ? refused.promise : accepted());
  const send = sendMessage(ctx, text);
  const [[original, sending]] = ctx.state.session.localMessages;
  assert.equal(sending.status, "sending");
  assert.equal(currentRunStage(ctx.state), null, "ordinary sends show progress only in the bubble");
  assert.equal(ctx.state.draft, "");
  assert.deepEqual(sending.optimistic.attachments, [attachment]);
  setDraft(ctx, "Other draft");
  refused.resolve(Response.json({ error: "offline", details: { submitted: false, stage: "wake" } }, { status: 503 }));
  assert.equal(await send, false);
  const failure = ctx.state.session.localMessages.get(original);
  assert.equal(failure.status, "failed");
  assert.ok(failure.error && failure.error !== "offline", "the bubble shows Web text, not the backend message");
  assert.equal(ctx.state.draft, "Other draft");
  await resendLocalMessage(ctx, original);
  assert.deepEqual(calls.map(({ kind }) => kind), ["send", "send"]);
  assert.notEqual(calls[1].payload.requestId, original);
  assert.deepEqual(calls[1].payload.references, [reference, { type: "browser-upload", source: "browser", path: attachment.path }]);
  assert.equal(calls[1].payload.message, text);
  assert.equal(ctx.state.draft, "Other draft");
  assert(!ctx.state.session.localMessages.has(original));
  assert.equal(ctx.state.session.localMessages.get(calls[1].payload.requestId).status, "accepted");
});

test("unknown keeps the bubble across a restore; explicit resend waits for withdrawal before a new send", async (t) => {
  const status = Promise.withResolvers();
  const { ctx, calls } = fixture(t, (kind) => {
    if (kind === "send-status") return status.promise;
    if (calls.length === 1) throw new TypeError("connection lost");
    return accepted();
  });
  assert.equal(await sendMessage(ctx, text), false);
  const [[id, unknown]] = ctx.state.session.localMessages;
  assert.equal(unknown.status, "unknown");
  assert.equal(ctx.state.draft, "");
  restoreSession(ctx, sessionId);
  assert.deepEqual(ctx.state.session.localMessages.get(id).optimistic, unknown.optimistic);
  const resend = resendLocalMessage(ctx, id);
  await new Promise(setImmediate);
  assert.deepEqual(calls.map(({ kind }) => kind), ["send", "send-status"]);
  assert.deepEqual(calls[1].payload, { requestId: id, streamId: "process:host" });
  status.resolve(Response.json({ status: "refused" }));
  await resend;
  assert.deepEqual(calls.map(({ kind }) => kind), ["send", "send-status", "send"]);
  assert.notEqual(calls[2].payload.requestId, id);
  assert.equal(ctx.state.draft, "");
});

test("edit moves only the selected refused bubble and its sources back to the composer without a send", async (t) => {
  const { ctx, calls } = fixture(t, () => Response.json({ accepted: false, error: "Rejected" }));
  const excerpt = { type: "message", source: "user", sessionId, entryId: "entry", text: "Edited excerpt", offset: 2 };
  ctx.state.references = [excerpt, reference];
  await sendMessage(ctx, text);
  setDraft(ctx, "Next draft");
  const [id] = ctx.state.session.localMessages.keys();
  editLocalMessage(ctx, id);
  assert.equal(ctx.state.draft, `${text}\n\nNext draft`);
  assert.deepEqual(ctx.state.attachments, [attachment]);
  assert.deepEqual(ctx.state.references, [excerpt, reference]);
  assert.deepEqual(calls[0].payload.references.map((part) => part.type), ["message", "session", "browser-upload"]);
  assert.equal(ctx.state.session.localMessages.size, 0);
  assert.deepEqual(calls.map(({ kind }) => kind), ["send"]);
});


test("slash commands have no bubble and retain progress in the operation bar", async (t) => {
  const reply = Promise.withResolvers();
  const { ctx } = fixture(t, () => reply.promise);
  const send = sendMessage(ctx, "/name example");
  assert.equal(currentRunStage(ctx.state)?.stage, "sending");
  reply.resolve(accepted());
  await send;
  assert.notEqual(currentRunStage(ctx.state)?.stage, "sending");
});


test("an extension command clears its unchanged draft when completion arrives before POST", async (t) => {
  for (const replacement of [null, "Next draft"]) {
    const reply = Promise.withResolvers();
    const { ctx } = fixture(t, () => reply.promise);
    setDraft(ctx, "/shake");
    const send = sendMessage(ctx, "/shake");
    const [[requestId, local]] = ctx.state.session.localMessages;
    assert.equal(local.optimistic, undefined);
    assert.equal(ctx.state.draft, "/shake");
    if (replacement !== null) setDraft(ctx, replacement);
    handleOperationCompletion(ctx, { operationId: "op", status: "completed", requestIds: [requestId] }, { timestamp: new Date().toISOString() });
    assert.equal(ctx.state.session.localMessages.has(requestId), false);
    reply.resolve(accepted());
    assert.equal(await send, true);
    assert.equal(ctx.state.draft, replacement ?? "");
    assert.deepEqual(ctx.state.attachments, []);
    assert.deepEqual(ctx.state.references, []);
    assert.equal(ctx.state.session.localMessages.has(requestId), false);
    restoreSession(ctx, sessionId);
    assert.equal(ctx.state.draft, replacement ?? "");
    t.mock.restoreAll();
  }
});

test("editing an unknown send doesn't wait for status or replay the input", async (t) => {
  const status = Promise.withResolvers();
  const { ctx, calls } = fixture(t, (kind) => {
    if (kind === "send-status") return status.promise;
    throw new TypeError("connection lost");
  });
  await sendMessage(ctx, text);
  const [[id, unknown]] = ctx.state.session.localMessages;
  assert.equal(unknown.status, "unknown");
  editLocalMessage(ctx, id);
  assert.equal(ctx.state.draft, text);
  assert.equal(ctx.state.session.localMessages.size, 0);
  status.resolve(Response.json({ status: "handled" }));
  await new Promise(setImmediate);
  assert.equal(ctx.state.draft, text);
  assert.deepEqual(calls.map(({ kind }) => kind), ["send", "send-status"]);
});
