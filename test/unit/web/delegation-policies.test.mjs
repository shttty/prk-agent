import assert from "node:assert/strict";
import { test } from "node:test";
import { delegationDescription, delegationOptions } from "../../../web/sessions/delegation/delegation-constants.ts";
import { delegationLevel } from "../../../web/sessions/details/delegation-level.ts";
import { initialState } from "../../../web/workbench/store/initial-state.ts";
import { applyWorkbenchSnapshot } from "../../../web/workbench/store/workbench-snapshot/apply-workbench-snapshot.ts";
import { handleCollectionEvent } from "../../../web/workbench/store/workbench-snapshot/handle-collection-event.ts";
import { buildMainSpacePayload } from "../../../web/settings/main-space/build-main-space-payload.ts";
import { resolveSettingsSection, SETTINGS_SECTION_ORDER } from "../../../web/settings/dialog/resolve-settings-section.ts";
import { delegationSelectOptions } from "../../../web/settings/select/delegation-select-options.ts";
import { filterSelectOptions } from "../../../web/settings/select/filter-select-options.ts";
import { modelSelectOptions } from "../../../web/settings/select/model-select-options.ts";
import { belongsToMainGroup } from "../../../web/sessions/sidebar/grouping/belongs-to-main-group.ts";
import { treeParent } from "../../../web/sessions/sidebar/grouping/tree-parent.ts";
import { viewGroupKey } from "../../../web/sessions/sidebar/grouping/view-group-key.ts";
import { MAIN_GROUP } from "../../../web/sessions/sidebar/sidebar-constants.ts";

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
  const policies = { z: custom, eager, triage: eager, restrained: eager, always: eager, gated: eager, "02": custom, a: custom };
  assert.deepEqual(delegationOptions(policies).map((option) => option.value), ["gated", "restrained", "eager", "always", "triage", "02", "a", "z"]);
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

test("main space payload keeps explicit values and drops blank optionals", () => {
  assert.deepEqual(buildMainSpacePayload({
    delegation: "triage", model: " ", thinkingLevel: "", defaultCwd: " ", capabilities: {}, defaultSubscribe: false, instructions: "   ",
  }), { delegation: "triage", defaultSubscribe: false });
  assert.deepEqual(buildMainSpacePayload({
    delegation: "triage", model: "demo/fast", thinkingLevel: "low", defaultCwd: " /srv/main ", capabilities: { "tool:ask": false }, defaultSubscribe: true, instructions: "Extra.",
  }), { delegation: "triage", defaultSubscribe: true, model: "demo/fast", thinkingLevel: "low", defaultCwd: "/srv/main", capabilities: { "tool:ask": false }, instructions: "Extra." });
});

test("children spawned by main stay under MAIN_GROUP instead of leaking to ungrouped", () => {
  const main = { sessionId: "m1", label: "Main", target: "local", main: true, state: "idle" };
  const child = { sessionId: "c1", label: "Research", target: "local", main: false, state: "running", derivation: { owner: "m1", lifecycle: "temporary" } };
  const grand = { sessionId: "c2", label: "Sub", target: "local", main: false, state: "idle", derivation: { owner: "c1", lifecycle: "temporary" } };
  const promoted = { sessionId: "p1", label: "Upgraded", target: "local", main: false, state: "idle", derivation: { lifecycle: "user" } };
  const rows = new Map([["m1", main], ["c1", child], ["c2", grand], ["p1", promoted]]);
  assert.equal(belongsToMainGroup(child, rows), true);
  assert.equal(belongsToMainGroup(grand, rows), true);
  assert.equal(belongsToMainGroup(promoted, rows), false);
  for (const projectView of [true, false]) {
    assert.equal(viewGroupKey(child, projectView, rows), MAIN_GROUP);
    assert.equal(treeParent(child, rows, projectView), "m1");
    assert.equal(treeParent(grand, rows, projectView), "c1");
    assert.notEqual(viewGroupKey(promoted, projectView, rows), MAIN_GROUP);
  }
});

test("settings section resolver keeps the flat navigation order and legacy visual-effects alias", () => {
  assert.deepEqual(SETTINGS_SECTION_ORDER, [
    "general", "appearance", "targets", "artifacts", "provider-auth", "entries",
    "main-space", "subsessions", "tools", "plugins", "skills", "memory", "soul", "system", "archive",
  ]);
  assert.deepEqual(resolveSettingsSection(null, false), { section: "general", addTarget: false });
  assert.deepEqual(resolveSettingsSection(null, true), { section: null, addTarget: false });
  assert.deepEqual(resolveSettingsSection("general", false), { section: "general", addTarget: false });
  assert.deepEqual(resolveSettingsSection("visual-effects", false), { section: "appearance", addTarget: false });
  assert.deepEqual(resolveSettingsSection("artifacts", false), { section: "artifacts", addTarget: false });
  assert.deepEqual(resolveSettingsSection("main-space", false), { section: "main-space", addTarget: false });
  assert.deepEqual(resolveSettingsSection("targets:add", false), { section: "targets", addTarget: true });
});

test("settings select builders keep layered descriptions, empty inheritance, custom values and search filtering", () => {
  const longDesc = "Main 分诊：杂活与调研派给轻量临时子会话，项目开发转给顶层项目会话。";
  const policies = { triage: { description: longDesc, prompt: "p" }, custom };
  const layered = delegationSelectOptions({ policies, current: "retired-custom", allowUnset: true });
  assert.equal(layered[0].value, "");
  assert.equal(layered[0].label, "不注入");
  assert.deepEqual(layered[1], { value: "triage", label: "triage", description: longDesc, mono: true });
  assert.equal(layered.at(-1).value, "retired-custom");

  const models = modelSelectOptions(
    [{ value: "clp/claude-opus-4-6", label: "Claude Opus 4.6", provider: "clp" }, { value: "cpa/gemini-4", label: "Gemini 4", provider: "cpa" }],
    "legacy/custom-model",
    "跟随全局默认",
  );
  assert.deepEqual(models.map((item) => item.value), ["", "legacy/custom-model", "clp/claude-opus-4-6", "cpa/gemini-4"]);
  const meta = new Map(models.map((item) => [item.value || "__prk_empty__", item]));
  const items = models.map((item) => ({ value: item.value || "__prk_empty__", label: item.label }));
  assert.deepEqual(filterSelectOptions(items, "cpa gem", meta).map((item) => item.value), ["cpa/gemini-4"]);
  assert.deepEqual(filterSelectOptions(items, "opus", meta).map((item) => item.value), ["clp/claude-opus-4-6"]);
});
