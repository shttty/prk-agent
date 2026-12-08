import assert from "node:assert/strict";
import test from "node:test";
import { rowState } from "../../../web/sessions/sidebar/labels/row-state.js";
import { highestUnder } from "../../../web/sessions/sidebar/grouping/highest-under.js";

test("the sidebar shows the highest-priority state in a folded subtree", () => {
  const stopped = { sessionId: "child", state: "idle", stopped: true };
  const blocked = { ...stopped, sessionId: "grandchild", blocked: true };
  const done = { sessionId: "sibling", state: "idle", done: true };
  const running = { sessionId: "other", state: "running" };
  const background = { sessionId: "background", state: "background", done: true };
  const tree = new Map([[stopped.sessionId, [blocked]]]);
  assert.equal(rowState(blocked).tone, "warn");
  assert.equal(rowState(stopped).tone, "error");
  assert.equal(rowState({ state: "idle", retryPending: true }).key, "running");
  assert.equal(highestUnder([running, stopped, done], tree).key, "blocked");
  assert.equal(highestUnder([running, stopped, done]).key, "stopped");
  assert.equal(highestUnder([done, running], tree).key, "running");
  assert.equal(rowState(background).key, "background");
  assert.equal(rowState(background).tone, "background");
  assert.equal(rowState({ ...background, state: "sleeping" }).key, "done");
  assert.equal(rowState({ ...background, state: "running" }).key, "running");
  assert.equal(highestUnder([background, done, running], tree).key, "running");
  assert.equal(highestUnder([done, background], tree).key, "background");
  assert.equal(highestUnder([background, stopped]).key, "stopped");
  assert.equal(highestUnder([done], tree).key, "done");
  assert.equal(rowState({ ...done, state: "sleeping" }).key, "done");
  assert.equal(rowState({ ...done, state: "running" }).key, "running");
});

test("an idle row shows detached kernel processes without changing its session state", () => {
  const kernel = { kind: "kernel", ownership: "detached" };
  const terminal = { kind: "terminal", ownership: "detached" };
  const idle = { state: "idle", monitor: { processes: [kernel, terminal] } };
  assert.deepEqual(rowState(idle), { key: "detached", label: "脱管进程", tone: "detached" });
  assert.equal(rowState({ ...idle, state: "background" }).key, "background");
  assert.equal(rowState({ ...idle, state: "running" }).key, "running");
  assert.equal(rowState({ ...idle, state: "sleeping" }).key, "sleeping");
  assert.equal(rowState({ ...idle, blocked: true }).key, "blocked");
  assert.equal(rowState({ ...idle, done: true }).key, "detached");
  assert.equal(rowState({ ...idle, done: true, monitor: { processes: [terminal] } }).key, "done");
  assert.equal(rowState({ ...idle, monitor: { processes: [{ ...kernel, ownership: "unknown" }] } }).key, "idle");
  assert.equal(highestUnder([idle]), undefined, "a detached label does not create a group or child indicator");
});
