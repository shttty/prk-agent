import assert from "node:assert/strict";
import { test } from "node:test";
import { initializeStoreContext } from "../../../web/workbench/store/initialize-store-context.ts";
import { sendMessage } from "../../../web/workbench/store/messages/send-message.ts";
import { handleSsePayload } from "../../../web/workbench/store/session-stream/handle-sse-payload.ts";
import { closeEventSource } from "../../../web/workbench/store/session-stream/close-event-source.ts";

class FakeSource {
  static OPEN = 1;
  static CLOSED = 2;
  readyState = FakeSource.OPEN;
  addEventListener() {}
  close() { this.readyState = FakeSource.CLOSED; }
}

globalThis.EventSource = FakeSource;
globalThis.location = new URL("http://local.invalid/");

const base = { sessionId: "session-1", streamId: "process:host", sequence: 1, messages: [], recentOperations: [], state: "idle" };
const accepted = () => Response.json({ accepted: true, operationId: "op" });

function fixture(t, respond = accepted) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  t.mock.method(globalThis, "fetch", respond);
  const ctx = initializeStoreContext("/api");
  ctx.source = new FakeSource();
  ctx.workbenchSource = new FakeSource();
  ctx.state = { ...ctx.state, selectedSessionId: base.sessionId, session: {
    ...ctx.state.session, snapshot: base, streamId: base.streamId, lastSequence: base.sequence, extensionUiClientId: "", connection: "connected",
  } };
  return ctx;
}

test("an accepted send with a silent session SSE closes it and resubscribes, not the workbench stream", async (t) => {
  const ctx = fixture(t);
  const { source, workbenchSource } = ctx;
  assert.equal(await sendMessage(ctx, "hi"), true);
  t.mock.timers.tick(2_499);
  assert.equal(ctx.source, source);
  t.mock.timers.tick(1);
  assert.notEqual(ctx.source, source);
  assert.equal(source.readyState, FakeSource.CLOSED);
  assert.equal(ctx.workbenchSource, workbenchSource);
  assert.equal(ctx.state.session.banner, null);
});

test("SSE progress can precede HTTP admission, and a fresh same-sequence snapshot also disarms the check", async (t) => {
  const reply = Promise.withResolvers();
  const ctx = fixture(t, () => reply.promise.then((response) => response.clone()));
  const source = ctx.source;
  const send = sendMessage(ctx, "hi");
  handleSsePayload(ctx, { type: "request_accepted", operationId: "op", requestId: [...ctx.state.session.localMessages.keys()][0], sessionId: base.sessionId, streamId: base.streamId, sequence: 2 });
  reply.resolve(accepted());
  await send;
  assert.equal(ctx.sendProgressChecks.size, 0);
  await sendMessage(ctx, "hi again");
  assert.equal(ctx.sendProgressChecks.size, 1);
  handleSsePayload(ctx, { snapshot: { ...base, sequence: 2 } });
  t.mock.timers.tick(2_500);
  assert.equal(ctx.sendProgressChecks.size, 0);
  assert.equal(ctx.source, source);
});

test("closing or replacing the session stream disarms an accepted send's pending check", async (t) => {
  const ctx = fixture(t);
  await sendMessage(ctx, "hi");
  handleSsePayload(ctx, { snapshot: { ...base, streamId: "process:next-host" } });
  assert.equal(ctx.sendProgressChecks.size, 0);
  await sendMessage(ctx, "hi again");
  assert.equal(ctx.sendProgressChecks.size, 1);
  closeEventSource(ctx);
  t.mock.timers.tick(2_500);
  assert.equal(ctx.sendProgressChecks.size, 0);
  assert.equal(ctx.source, null);
});

test("send uses the longer request timeout only when a session needs waking or starting", async (t) => {
  const ctx = fixture(t);
  const deadline = t.mock.method(AbortSignal, "timeout");
  await sendMessage(ctx, "idle send");
  ctx.state.session.snapshot = { ...base, state: "sleeping" };
  await sendMessage(ctx, "sleeping send");
  assert.deepEqual(deadline.mock.calls.map(({ arguments: args }) => args[0]), [15_000, 30_000]);
  closeEventSource(ctx);
});
