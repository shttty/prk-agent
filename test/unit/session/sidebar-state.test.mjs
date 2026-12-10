import assert from "node:assert/strict";
import test from "node:test";
import { rowState } from "../../../web/sessions/sidebar/labels/row-state.js";
import { highestUnder } from "../../../web/sessions/sidebar/grouping/highest-under.js";
import { foldCounts } from "../../../web/sessions/sidebar/grouping/fold-counts.js";
import { filterSidebarTree } from "../../../web/sessions/sidebar/grouping/filter-sidebar-tree.js";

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
  assert.equal(rowState({ ...background, state: "sleeping" }).key, "done");
  assert.equal(rowState({ ...background, state: "running" }).key, "running");
  assert.equal(highestUnder([background, done, running], tree).key, "running");
  assert.equal(highestUnder([done, background], tree).key, "background");
  assert.equal(highestUnder([background, stopped]).key, "stopped");
  assert.equal(highestUnder([done], tree).key, "done");
  assert.equal(rowState({ ...done, state: "sleeping" }).key, "done");
  assert.equal(rowState({ ...done, state: "running" }).key, "running");
});

test("foldCounts shares blocked/stopped/running buckets (including background) and filterSidebarTree keeps ancestor paths", () => {
  const parent = { sessionId: "p", state: "idle" };
  const child = { sessionId: "c", state: "idle", stopped: true };
  const bg = { sessionId: "bg", state: "background" };
  const wait = { sessionId: "w", state: "idle", blocked: true };
  const idle = { sessionId: "i", state: "idle" };
  const all = foldCounts([parent, child, bg, wait, idle], true);
  assert.deepEqual(all.map(({ key, count }) => [key, count]), [["blocked", 1], ["stopped", 1], ["running", 1]]);
  assert.deepEqual(foldCounts([idle], false), []);
  const groups = [
    { id: "space:main", name: "main", sessions: [idle] },
    { id: "proj:a", name: "A", sessions: [parent, child, bg] },
  ];
  const childrenOf = new Map([["p", [child, bg]]]);
  const filtered = filterSidebarTree(groups, childrenOf, "stopped");
  assert.deepEqual(filtered.groups.map((g) => [g.id, g.sessions.map((s) => s.sessionId)]), [["proj:a", ["p", "c"]]]);
  assert.deepEqual(filtered.childrenOf.get("p")?.map((s) => s.sessionId), ["c"]);
});
