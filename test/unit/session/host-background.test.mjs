import assert from "node:assert/strict";
import test from "node:test";
import { isIdle } from "../../../src/sessions/host/operations/is-idle.ts";
import { reconcileBackground } from "../../../src/sessions/host/operations/reconcile-background.ts";
import { setState } from "../../../src/sessions/host/operations/set-host-state.ts";

function host() {
  const sources = { cells: [], terminals: [], children: false };
  const events = [], idle = [];
  const state = {
    state: "idle", sessionId: "session", streamId: "stream", sequence: 0, session: { isStreaming: false }, inbox: [], lifecycleTasks: new Set(), listeners: new Set([(event) => events.push(event)]), deliveries: [],
    options: { kernel: { getSnapshot: () => ({ activeCells: sources.cells }) }, terminals: { getSnapshot: () => sources.terminals },
      activeChildren: { get: () => sources.children }, onSessionIdle: (...edge) => idle.push(edge) },
  };
  return { state, events, idle, sources };
}

test("only managed work enters background; all sources must clear before the host becomes idle", () => {
  const { state, events, idle, sources } = host();
  sources.terminals = [{ owner: "user", runningCommand: {} }];
  reconcileBackground(state);
  assert.equal(state.state, "idle");
  assert(isIdle(state));
  sources.cells = [{}];
  reconcileBackground(state);
  assert.equal(state.state, "background");
  assert(!isIdle(state));
  sources.terminals.push({ owner: "model", runningCommand: {} });
  sources.cells = [];
  reconcileBackground(state);
  sources.children = true;
  sources.terminals = [];
  reconcileBackground(state);
  assert.equal(state.state, "background");
  assert.equal(idle.length, 0);
  sources.children = false;
  reconcileBackground(state);
  assert(isIdle(state));
  assert.deepEqual(events.map(({ details }) => [details.state, details.completed]), [["background", undefined], ["idle", undefined]]);
  assert.deepEqual(idle, [["background", undefined]]);
});

test("a completed operation does not mark a running to background edge as idle", () => {
  const { state, events, idle } = host();
  const settlement = { completion: { status: "completed" }, interruption: {} };
  setState(state, "running");
  setState(state, "background", settlement);
  assert.equal(idle.length, 0);
  setState(state, "idle");
  assert.deepEqual(idle, [["background", settlement]]);
  assert.deepEqual(events.map(({ details }) => [details.state, details.completed]), [["running", undefined], ["background", undefined], ["idle", true]]);
});
