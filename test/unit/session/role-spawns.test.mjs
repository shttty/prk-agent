import assert from "node:assert/strict";
import { test } from "node:test";
import { parseDerivationConfig } from "../../../src/config/derivation/parse-config.ts";
import { renderSessions } from "../../../src/plugins/sessions/prompt/render.ts";
import { buildDerivationPayload } from "../../../web/settings/subsessions/build-derivation-payload.js";
import { renderMain } from "../../../src/plugins/sessions/prompt/main/render.ts";
import { toolEnabled } from "../../../src/sessions/runtime/capabilities/is-tool-enabled.ts";
import { DEFAULT_DELEGATION_POLICIES } from "../../../src/config/session/delegation-levels.ts";

const defaultsDraft = {
  delegation: "eager", delegationPolicies: {}, defaultToolMode: "", defaultIsolated: false, maxDepth: 3,
  defaultInstructions: "x", defaultCapabilities: {},
};
const parse = (roles) => parseDerivationConfig({ derivation: { roles } });

test("role spawns keep their meaning: omitted is unrestricted, empty is none", () => {
  const { roles } = parse({ lead: { spawns: ["task", "worker"] }, worker: {}, leaf: { spawns: [] } });
  assert.deepEqual(roles.lead.spawns, ["task", "worker"]);
  assert.deepEqual(roles.leaf.spawns, []);
  assert.equal(roles.worker.spawns, undefined);
  assert.deepEqual(roles.task.spawns, ["small", "task"]);
  assert.deepEqual(roles.small.spawns, []);
  assert.equal(roles.small.toolMode, undefined);
  assert.equal(roles.research.toolMode, undefined);
});

test("role spawns accept only configured role names in a list", () => {
  assert.throws(() => parse({ lead: { spawns: ["ghost"] } }), /role "lead" spawns unknown role "ghost"/);
  assert.throws(() => parse({ task: { spawns: ["task", "gone"] } }), /unknown role "gone"/);
  assert.deepEqual(parse({ small: { spawns: ["task"] } }).roles.small.spawns, ["task"]);
  assert.throws(() => parse({ lead: { spawns: "task" } }), /spawns must be a list of role names/);
  assert.throws(() => parse({ lead: { spawns: [1] } }), /spawns must be a list of role names/);
});

const rolesBlock = (roles) => renderSessions(undefined, "eager", ["session_spawn"], roles);
const taskAndSmall = [{ name: "small", description: "Fast role." }, { name: "task", description: "Default role." }];

test("the sessions section lists spawnable roles as name: description with the default role hint", () => {
  const text = rolesBlock([{ name: "lead", description: "Plans work." }, { name: "plain" }, ...taskAndSmall]);
  assert.match(text, /^Roles for session_spawn:\nlead: Plans work\.\nplain\nsmall: Fast role\.\ntask: Default role\.\nOmit role for task\.$/m);
  assert.equal(rolesBlock(taskAndSmall), rolesBlock(taskAndSmall));
});

test("a restricted role list shows only what is allowed and never suggests omitting role without task", () => {
  const text = rolesBlock([taskAndSmall[0]]);
  assert.match(text, /^Roles for session_spawn:\nsmall: Fast role\.\nPass an explicit role\.$/m);
  assert.doesNotMatch(text, /task: Default/);
});

test("an empty spawns list says the role cannot spawn and a session without session_spawn lists nothing", () => {
  assert.match(rolesBlock([]), /^Your role or delegation policy has no spawnable roles; handle the task directly\.$/m);
  assert.doesNotMatch(rolesBlock([]), /Roles for session_spawn/);
  assert.equal(renderSessions(undefined, "eager", ["session_list"], taskAndSmall), "");
  assert.doesNotMatch(renderSessions(undefined, "eager", ["session_spawn"]), /Roles for session_spawn|no spawnable roles/);
});

test("saving roles from the settings page keeps spawns, including the empty list", () => {
  const { roles } = buildDerivationPayload(defaultsDraft, { lead: { spawns: ["task"] }, leaf: { spawns: [], instructions: "" }, open: {} }, {});
  assert.deepEqual(roles, { lead: { spawns: ["task"] }, leaf: { spawns: [], instructions: "" }, open: {} });
});

test("built-in small and research inherit default toolMode unless explicitly overridden", () => {
  const inherited = parseDerivationConfig({
    derivation: buildDerivationPayload(defaultsDraft, { small: { spawns: [] }, research: { isolated: false, spawns: [] } }, {}),
  });
  assert.equal(inherited.roles.small.toolMode, undefined);
  assert.equal(inherited.roles.research.toolMode, undefined);
  const overridden = parseDerivationConfig({
    derivation: buildDerivationPayload(defaultsDraft, { small: { toolMode: "direct" }, research: { toolMode: "code" } }, {}),
  });
  assert.equal(overridden.roles.small.toolMode, "direct");
  assert.equal(overridden.roles.research.toolMode, "code");
});

test("derivation default capabilities use the same switch validation as role capabilities", () => {
  const defaultCapabilities = { "tool:session_list": false, "lazy:tool:session_send": true, "load:package:/tmp/probe": false };
  assert.equal(parseDerivationConfig({}).defaultCapabilities, undefined);
  assert.deepEqual(parseDerivationConfig({ derivation: { defaultCapabilities } }).defaultCapabilities, defaultCapabilities);
  for (const invalid of [null, [], { "tool:session_list": "off" }, { "unknown:session_list": false }, { "group:tools:local": false }]) {
    assert.throws(() => parseDerivationConfig({ derivation: { defaultCapabilities: invalid } }), /defaultCapabilities must map capability IDs to booleans/);
  }
});

test("the derivation payload keeps explicit default switches and omits a cleared map", () => {
  const draft = { ...defaultsDraft, defaultCapabilities: { "tool:session_list": false } };
  assert.deepEqual(buildDerivationPayload(draft, {}, {}).defaultCapabilities, draft.defaultCapabilities);
  assert.equal(Object.hasOwn(buildDerivationPayload(defaultsDraft, {}, {}), "defaultCapabilities"), false);
});

test("role delegation accepts factory policy IDs and rejects unconfigured values", () => {
  for (const level of ["gated", "restrained", "eager", "always"]) {
    assert.equal(parse({ lead: { delegation: level } }).roles.lead.delegation, level);
  }
  assert.equal(parse({ lead: {} }).roles.lead.delegation, undefined);
  for (const invalid of ["", "auto", true, 1, null]) {
    assert.throws(() => parse({ lead: { delegation: invalid } }), /delegation must reference a configured delegation policy/);
  }
});

test("derived sessions render delegation policy only when their role explicitly configures one and can spawn", () => {
  const child = { depth: 1, parentLabel: "Root" };
  assert.doesNotMatch(renderSessions(child, "eager", ["session_spawn"], taskAndSmall), /Delegation policy:/);
  assert.match(renderSessions({ ...child, delegation: "eager" }, "gated", ["session_spawn"], taskAndSmall), /Delegation policy: eager\./);
  assert.doesNotMatch(renderSessions({ ...child, delegation: "eager" }, "gated", ["session_spawn"], []), /Delegation policy:/);
  assert.match(renderSessions(undefined, "restrained", ["session_spawn"], taskAndSmall), /Delegation policy: restrained\./);
  assert.doesNotMatch(renderSessions(undefined, "restrained", ["session_spawn"], []), /Delegation policy:/);
});

test("saving roles from the settings page preserves valid delegation and omits blank values", () => {
  const custom = { scope: "session", prompt: "Let the lead coordinate." };
  const draft = { ...defaultsDraft, delegation: "custom", delegationPolicies: { custom } };
  const { roles } = buildDerivationPayload(draft, { lead: { delegation: "custom" }, plain: { delegation: "" } }, {});
  assert.deepEqual(roles, { lead: { delegation: "custom" }, plain: {} });
});

test("peer etiquette and deep observation are gated on the relevant tools, not spawn", () => {
  const text = renderSessions(undefined, "eager", ["session_send", "session_read_tool"]);
  assert.match(text, /ask the sibling, peer, or parent/);
  assert.match(text, /inspect tool arguments and results/);
  assert.doesNotMatch(text, /session_subscribe|session_spawn/);
  const push = renderSessions(undefined, "eager", ["session_subscribe"]);
  assert.match(push, /receive another session’s state changes without polling/);
  assert.doesNotMatch(push, /session_read_tool|session_send/);
});

test("persist custom policies and only changed factory fields, preserving omitted and empty spawns", () => {
  const builtinPolicies = {
    always: { scope: "session", description: "Factory summary", prompt: "Factory prompt" },
    eager: { scope: "session", prompt: "Eager prompt" },
  };
  const custom = { scope: "session", prompt: "Only use the lead", spawns: ["task"] };
  const derivation = buildDerivationPayload({ ...defaultsDraft, delegationPolicies: {
    ...builtinPolicies,
    always: { ...builtinPolicies.always, description: "", spawns: [] },
    custom,
    open: { scope: "session", prompt: "May spawn any role" },
  } }, {}, builtinPolicies);
  assert.deepEqual(derivation.delegationPolicies, {
    always: { description: "", spawns: [] }, custom, open: { scope: "session", prompt: "May spawn any role" },
  });
  assert.deepEqual(parseDerivationConfig({ derivation }).delegationPolicies.custom, custom);
  assert.equal(Object.hasOwn(buildDerivationPayload({ ...defaultsDraft, delegationPolicies: builtinPolicies }, {}, builtinPolicies), "delegationPolicies"), false);
});

test("main prompt drops hardcoded 10s/no-children copy and appends optional instructions", () => {
  const base = renderMain();
  assert.doesNotMatch(base, /timeout=10|10 seconds|Main has no child sessions/);
  assert.match(renderMain("Prefer small for quick checks."), /Prefer small for quick checks\.\n<\/main>$/);
  assert.equal(renderMain("   "), base);
});

test("main enables session_spawn according to its delegation policy spawns list", () => {
  const policies = { ...DEFAULT_DELEGATION_POLICIES, closed: { scope: "main", prompt: "No children.", spawns: [] } };
  const check = (delegation) => toolEnabled({
    delegation,
    toolMode: "direct",
    toolInventory: [],
    capabilityOverrides: {},
    sessionOptions: { delegation: "eager" },
    dependencies: {
      capabilityDefaults: () => ({ capabilities: {}, localTools: false }),
      sessions: { isMain: () => true, isUserSession: () => true, delegationSettings: () => ({ scope: "main", delegation: "triage", delegationPolicies: policies }) },
    },
    target: { capabilities: {} },
    sessionManager: { getSessionId: () => "main-1" },
  }, "session_spawn");
  assert.equal(check("triage"), true);
  assert.equal(check("eager"), true);
  assert.equal(check("closed"), false);
});
