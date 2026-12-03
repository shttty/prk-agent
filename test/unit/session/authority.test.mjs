import assert from "node:assert/strict";
import test from "node:test";
import { canControl } from "../../../src/sessions/session-control/can-control.ts";
import { isBusy } from "../../../web/chat/conversation/is-busy.js";

test("control follows main membership or the owner chain, never mere proximity", () => {
  const target = { ownerChain: ["parent", "grandparent"] };
  assert.equal(canControl({ sessionId: "main-1", main: true }, target), true);
  assert.equal(canControl({ sessionId: "main-2", main: true }, target), true);
  assert.equal(canControl({ sessionId: "parent", main: false }, target), true);
  assert.equal(canControl({ sessionId: "grandparent", main: false }, target), true);
  assert.equal(canControl({ sessionId: "sibling", main: false }, target), false);
});

test("old acceptance does not override the authoritative session state", () => {
  const busy = (state) => isBusy({ session: { snapshot: { state }, operations: new Map([["old", { accepted: true }]]) } });
  assert.equal(busy("idle"), false);
  assert.equal(busy("sleeping"), false);
  assert.equal(busy("running"), true);
  assert.equal(busy("cancel_requested"), true);
});
