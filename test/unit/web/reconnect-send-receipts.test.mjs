import assert from "node:assert/strict";
import { test } from "node:test";
import { initializeStoreContext } from "../../../web/workbench/store/initialize-store-context.ts";
import { confirmUnknownSend } from "../../../web/workbench/store/messages/confirm-unknown-send.ts";
import { closeEventSource } from "../../../web/workbench/store/session-stream/close-event-source.ts";
import { handleSsePayload } from "../../../web/workbench/store/session-stream/handle-sse-payload.ts";
import { pendingUserMessages } from "../../../web/chat/conversation/messages/pending-user-messages.ts";

class FakeSource extends EventTarget {
  static OPEN = 1;
  static CLOSED = 2;
  readyState = FakeSource.OPEN;

  constructor(url) { super(); this.url = url; }
  close() { this.readyState = FakeSource.CLOSED; }
}

globalThis.EventSource = FakeSource;
globalThis.location = new URL("http://local.invalid/");

const base = { sessionId: "session-1", streamId: "process:host", sequence: 42, messages: [], recentOperations: [], state: "idle" };
const receipt = (status, streamId, operationId) => ({ status, streamId, operationId, text: "message", optimistic: { sentAt: 900, attachments: [], references: [], mode: "auto" } });
const pendingIds = ({ state: { session: { localMessages, snapshot } } }) => pendingUserMessages(localMessages, snapshot).map((item) => item.metadata.custom.requestId);
const statusReply = (operationId) => Response.json({ status: "accepted", operationId });

function fixture(snapshot, receipts) {
  const ctx = initializeStoreContext("/api");
  ctx.state = { ...ctx.state, selectedSessionId: snapshot.sessionId, session: {
    ...ctx.state.session, streamId: snapshot.streamId, lastSequence: snapshot.sequence, connection: "connected", extensionUiClientId: "", snapshot, localMessages: new Map(receipts),
  } };
  return ctx;
}

function observeWithStatus(t, ctx, operationId) {
  ctx.source = new FakeSource("session");
  ctx.workbenchSource = new FakeSource("workbench");
  t.after(() => closeEventSource(ctx));
  const requests = [];
  t.mock.method(globalThis, "fetch", async (request) => {
    const received = { path: new URL(request.url).pathname, method: request.method };
    requests.push(received);
    if (request.body) received.body = await request.json();
    return statusReply(operationId);
  });
  return requests;
}

function expectedStatusQuery(streamId) {
  return [{ path: "/api/sessions/session-1/send-status", method: "POST", body: { requestId: "request", streamId } }];
}

test("an acceptance receipt from a retired stream clears the bubble without reopening the live stream", async (t) => {
  const ctx = fixture(base, [["request", receipt("unknown", "process:retired")]]);
  const requests = observeWithStatus(t, ctx, "retired-op");
  const { source, workbenchSource } = ctx;
  assert.deepEqual(pendingIds(ctx), ["request"]);
  assert.equal(await confirmUnknownSend(ctx, "request"), "accepted");
  assert.equal(ctx.state.session.localMessages.has("request"), false);
  assert.deepEqual(pendingIds(ctx), []);
  assert.equal(ctx.source, source);
  assert.equal(ctx.workbenchSource, workbenchSource);
  assert.deepEqual(requests, expectedStatusQuery("process:retired"));
});

test("a same-stream acceptance for an inactive operation reopens only session SSE and its snapshot retires the old receipt", async (t) => {
  const ctx = fixture(base, [["request", receipt("unknown", base.streamId)]]);
  const requests = observeWithStatus(t, ctx, "evicted-op");
  const { source, workbenchSource } = ctx;
  assert.equal(await confirmUnknownSend(ctx, "request"), "accepted");
  assert.notEqual(ctx.source, source);
  assert.equal(ctx.source.url, "/api/sessions/session-1/events");
  assert.equal(source.readyState, FakeSource.CLOSED);
  assert.equal(ctx.workbenchSource, workbenchSource);
  assert.deepEqual(pendingIds(ctx), ["request"], "the held snapshot predates reconciliation");

  handleSsePayload(ctx, { snapshot: base });
  assert.equal(ctx.state.session.localMessages.has("request"), false);
  assert.deepEqual(pendingIds(ctx), []);
  assert.deepEqual(requests, expectedStatusQuery(base.streamId));
});

test("a current operation survives snapshots until its opening prompt is recorded, and queued sends stay in the SDK queue", async (t) => {
  const operation = { operationId: "current-op", startedAt: 1_000, state: "running", requestIds: ["request", "queued"] };
  const active = { ...base, state: "running", operation, queuedMessages: { steering: [], followUp: ["queued message"] } };
  const ctx = fixture(active, [["request", receipt("unknown", base.streamId)], ["queued", receipt("accepted", base.streamId, operation.operationId)]]);
  const requests = observeWithStatus(t, ctx, operation.operationId);
  const { source } = ctx;
  assert.equal(await confirmUnknownSend(ctx, "request"), "accepted");
  assert.equal(ctx.source, source);
  handleSsePayload(ctx, { snapshot: active });
  assert.deepEqual([...ctx.state.session.localMessages.keys()], ["request", "queued"]);
  assert.deepEqual(pendingIds(ctx), ["request"]);
  assert.deepEqual(ctx.state.session.snapshot.queuedMessages.followUp, ["queued message"]);

  handleSsePayload(ctx, { snapshot: { ...active, sequence: 43, messages: [{ role: "user", content: "rewritten by the Gateway", timestamp: 1_001 }] } });
  assert.deepEqual(pendingIds(ctx), []);
  assert.deepEqual(requests, expectedStatusQuery(base.streamId));
});

test("a wake snapshot drops the old stream's accepted receipts but preserves arrivals it names and pending sends", () => {
  const sleeping = { ...base, state: "sleeping" };
  const ctx = fixture(sleeping, [
    ["retired", receipt("accepted", base.streamId, "old-op")],
    ["opening", receipt("accepted", base.streamId, "new-op")],
    ["still-sending", receipt("sending", base.streamId)],
  ]);

  handleSsePayload(ctx, { snapshot: { ...base, streamId: "process:new-host", sequence: 1, state: "running",
    operation: { operationId: "new-op", startedAt: 1_000, state: "running", requestIds: ["opening"] },
  } });
  assert.deepEqual([...ctx.state.session.localMessages.keys()], ["opening", "still-sending"]);
  assert.deepEqual(pendingIds(ctx), ["opening", "still-sending"]);
});
