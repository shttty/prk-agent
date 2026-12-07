import assert from "node:assert/strict";
import { test } from "node:test";
import { delegationDescription, delegationOptions } from "../../../web/sessions/delegation/delegation-constants.ts";
import { delegationLevel } from "../../../web/sessions/details/delegation-level.ts";
import { initialState } from "../../../web/workbench/store/initial-state.ts";
import { applyWorkbenchSnapshot } from "../../../web/workbench/store/workbench-snapshot/apply-workbench-snapshot.ts";
import { handleCollectionEvent } from "../../../web/workbench/store/workbench-snapshot/handle-collection-event.ts";

const custom = { description: "限定角色", prompt: "Use the approved roles.", spawns: [] };
const eager = { prompt: "Delegate substantial work." };
const snapshot = { targets: [], sessions: [], delegationPolicies: { eager, custom } };
const collectionFrame = (delegationPolicies) => new MessageEvent("collection", {
  data: JSON.stringify({ type: "derivation_settings_changed", details: { delegationPolicies } }),
});

function context() {
  return { state: initialState(), listeners: new Set(), workbenchSource: new EventTarget() };
}

test("the active workbench stream is authoritative for the full policy table", () => {
  const ctx = context();
  applyWorkbenchSnapshot(ctx, snapshot, true);
  assert.deepEqual(ctx.state.delegationPolicies, { eager, custom });

  const { workbenchSource } = ctx;
  const updated = { eager, newPolicy: { prompt: "Delegate only when requested." } };
  handleCollectionEvent(ctx, workbenchSource, collectionFrame(updated));
  assert.deepEqual(ctx.state.delegationPolicies, updated, "the event replaces the table, dropping deleted policies");

  applyWorkbenchSnapshot(ctx, snapshot);
  assert.deepEqual(ctx.state.delegationPolicies, updated, "a late HTTP mutation reply must not restore deleted policies");

  ctx.workbenchSource = new EventTarget();
  applyWorkbenchSnapshot(ctx, snapshot, true);
  handleCollectionEvent(ctx, workbenchSource, collectionFrame(updated));
  assert.deepEqual(ctx.state.delegationPolicies, snapshot.delegationPolicies, "a retired stream cannot overwrite the reconnect snapshot");
});

test("a malformed policy table cannot partially replace a good table", () => {
  const ctx = context();
  applyWorkbenchSnapshot(ctx, snapshot, true);
  const prior = ctx.state.delegationPolicies;
  const { workbenchSource } = ctx;
  for (const invalid of [undefined, [], { " ": eager }, { eager, bad: { prompt: " " } }, { eager, bad: { ...eager, description: false } }, { eager, bad: { ...eager, spawns: [123] } }, { eager, bad: { ...eager, other: true } }]) {
    handleCollectionEvent(ctx, workbenchSource, collectionFrame(invalid));
    assert.equal(ctx.state.delegationPolicies, prior);
    assert.throws(() => applyWorkbenchSnapshot(ctx, { ...snapshot, delegationPolicies: invalid }, true));
    assert.equal(ctx.state.delegationPolicies, prior);
  }
});

test("policy UI orders configured built-ins before custom IDs and prefers the supplied description", () => {
  const policies = { z: custom, eager, restrained: eager, always: eager, gated: eager, "02": custom, a: custom };
  assert.deepEqual(delegationOptions(policies).map((option) => option.value), ["gated", "restrained", "eager", "always", "02", "a", "z"]);
  assert.deepEqual(delegationOptions({ z: custom }), [{ value: "z", label: "z · 限定角色" }]);
  assert.equal(delegationDescription({ ...custom, description: "限定\n  角色" }), "限定 角色");
  assert.equal(delegationDescription({ ...custom, description: " " }), custom.prompt);
  assert.equal(delegationDescription({ prompt: "🦊".repeat(150) }), `${"🦊".repeat(119)}…`);
});

test("a saved custom ID is still a session level even if the collection removes it", () => {
  assert.equal(delegationLevel({ delegation: "removed-policy" }), "removed-policy");
  assert.equal(delegationLevel({ delegation: " " }), null);
  assert.equal(delegationLevel(undefined), null);
});
