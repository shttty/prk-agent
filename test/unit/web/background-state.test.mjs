import assert from "node:assert/strict";
import test from "node:test";
import { initializeStoreContext } from "../../../web/workbench/store/initialize-store-context.ts";
import { handleStateChanged } from "../../../web/workbench/store/session-stream/handle-state-changed.ts";
import { handleCollectionEvent } from "../../../web/workbench/store/workbench-snapshot/handle-collection-event.ts";

const row = (sessionId) => ({ sessionId, state: "running" });

test("the selected host stream and other collection rows retain background until a genuine idle event", () => {
  const ctx = initializeStoreContext("/api");
  ctx.state = { ...ctx.state, selectedSessionId: "selected", sessions: new Map(["selected", "other"].map((id) => [id, row(id)])),
    session: { ...ctx.state.session, snapshot: row("selected") },
  };
  ctx.workbenchSource = {};
  const collection = (type, sessionId, details) => handleCollectionEvent(ctx, ctx.workbenchSource, new MessageEvent("collection", { data: JSON.stringify({ type, sessionId, details }) }));
  collection("session_background", "selected");
  assert.equal(ctx.state.sessions.get("selected").state, "running", "selected state only takes host frames");
  handleStateChanged(ctx, { details: { state: "background", operation: null } });
  collection("session_background", "other");
  assert.equal(ctx.state.session.snapshot.state, "background");
  assert.equal(ctx.state.sessions.get("selected").state, "background");
  assert.equal(ctx.state.sessions.get("other").state, "background");
  assert.equal(ctx.state.sessions.get("other").done, undefined);
  collection("session_idle", "other", { completed: true });
  assert.equal(ctx.state.sessions.get("other").state, "idle");
  assert.equal(ctx.state.sessions.get("other").done, true);
});
