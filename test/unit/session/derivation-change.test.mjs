import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePrkConfig } from "../../../src/config/document/parse-prk-config.ts";
import { DEFAULT_DELEGATION_POLICIES } from "../../../src/config/session/delegation-levels.ts";
import { parseDerivationChange } from "../../../src/config/derivation/parse-change.ts";
import { validateRequest } from "../../../src/gateway/wire/validate-request.ts";

test("a derivation settings change carries exactly the derivation table and one global delegation level", () => {
  for (const level of ["gated", "restrained", "eager", "always"]) {
    const change = parseDerivationChange({ derivation: { maxDepth: 2 }, delegation: level });
    assert.equal(change.delegation, level);
    assert.equal(change.derivation.maxDepth, 2);
    assert.deepEqual({ ...change.derivation.delegationPolicies }, DEFAULT_DELEGATION_POLICIES);
    assert.deepEqual(Object.keys(change.derivation.roles).sort(), ["research", "small", "task"]);
  }
  for (const delegation of [undefined, "", "auto", "triage", null, 1]) {
    assert.throws(() => parseDerivationChange({ derivation: {}, delegation }), /delegation must reference a configured delegation policy/);
  }
  for (const bad of [null, [], { delegation: "eager" }, { derivation: [], delegation: "eager" }, { derivation: {}, delegation: "eager", extra: true }]) {
    assert.throws(() => parseDerivationChange(bad), /exactly \{derivation: object, delegation\}/);
  }
  assert.throws(() => parseDerivationChange({ derivation: { maxDepth: 11 }, delegation: "eager" }), /maxDepth must be an integer from 1 to 10/);
});

test("custom policy IDs resolve in session and role settings; built-ins merge field by field", () => {
  const scout = { scope: "session", prompt: "Use scouts.", spawns: ["scout"] };
  const derivation = {
    roles: { scout: { delegation: "scout" } },
    delegationPolicies: { scout, eager: { description: "自定义", spawns: [] } },
  };
  const { delegation, derivation: resolved } = parseDerivationChange({ derivation, delegation: "scout" });
  assert.equal(delegation, "scout");
  assert.equal(resolved.roles.scout.delegation, "scout");
  assert.throws(() => parsePrkConfig({ derivation: { roles: { task: { delegation: "triage" } } } }));
  assert.deepEqual(resolved.delegationPolicies.scout, scout);
  assert.deepEqual(resolved.delegationPolicies.eager, { ...DEFAULT_DELEGATION_POLICIES.eager, description: "自定义", spawns: [] });
  assert.equal(parsePrkConfig({ derivation, session: { delegation: "scout" } }).session.delegation, "scout");
  assert.equal(parsePrkConfig({ session: { delegation: "always" } }).session.delegation, "always");
  for (const id of ["scout", "toString", "triage"]) assert.throws(() => parsePrkConfig({ session: { delegation: id } }), /session.delegation must reference/);
  assert.throws(() => parseDerivationChange({ derivation: { roles: derivation.roles }, delegation: "always" }), /role "scout" delegation must reference/);
  assert.throws(() => parseDerivationChange({ derivation: { delegationPolicies: { scout } }, delegation: "scout" }), /delegationPolicies.scout.spawns references unknown role "scout"/);
});

test("delegation policies reject empty IDs, invalid fields and missing custom prompts", () => {
  for (const [delegationPolicies, expected] of [
    [{ " ": { prompt: "Apply" } }, /IDs must not be empty/],
    [{ always: { prompt: " " } }, /always.prompt must be a non-empty string/],
    [{ custom: { prompt: "Custom" } }],
    [{ custom: { scope: "both", prompt: "Custom" } }],
    [{ triage: { scope: "session" } }],
    [{ custom: { scope: "session", description: "No prompt" } }, /custom.prompt must be a non-empty string/],
    [{ eager: { unsupported: false } }, /eager contains an unsupported field/],
    [{ eager: { description: 1 } }, /eager.description must be a string/],
    [{ eager: { spawns: "task" } }, /eager.spawns must be a list/],
    [{ eager: { spawns: [1] } }, /eager.spawns must be a list/],
  ]) assert.throws(() => parseDerivationChange({ derivation: { delegationPolicies }, delegation: "eager" }), expected);
});

test("main space config defaults to triage, validates all fields, and enforces policy references", () => {
  const defaults = parsePrkConfig({});
  assert.deepEqual(defaults.main, { delegation: "triage", defaultSubscribe: false });
  assert.deepEqual(defaults.derivation.delegationPolicies.triage.spawns, ["small", "research"]);
  assert.equal(defaults.derivation.roles.research.isolated, false);
  assert.deepEqual(defaults.derivation.roles.research.spawns, []);

  const configured = parsePrkConfig({
    derivation: { delegationPolicies: { quiet: { scope: "main", prompt: "Quiet.", spawns: [] } } },
    main: {
      delegation: "quiet",
      model: "demo/fast",
      thinkingLevel: "low",
      defaultCwd: "/srv/main",
      capabilities: { "tool:session_list": false },
      defaultSubscribe: true,
      instructions: "Keep answers short.",
    },
  });
  assert.deepEqual(configured.main, {
    delegation: "quiet",
    model: "demo/fast",
    thinkingLevel: "low",
    defaultCwd: "/srv/main",
    capabilities: { "tool:session_list": false },
    defaultSubscribe: true,
    instructions: "Keep answers short.",
  });

  for (const [main, expected] of [
    ["bad", /main must be an object/],
    [{ extra: 1 }, /unsupported field/],
    [{ delegation: "always" }],
    [{ delegation: "missing" }, /main.delegation must reference/],
    [{ model: "no-slash" }, /PROVIDER\/MODEL/],
    [{ thinkingLevel: "turbo" }, /main.thinkingLevel must be one of/],
    [{ defaultCwd: "relative/path" }, /main.defaultCwd must be an absolute path/],
    [{ capabilities: { "group:tools:local": true } }, /main.capabilities must map/],
    [{ defaultSubscribe: "yes" }, /main.defaultSubscribe must be a boolean/],
    [{ instructions: 1 }, /main.instructions must be a string/],
  ]) assert.throws(() => parsePrkConfig({ main }), expected);

  assert.equal(validateRequest({ v: 1, id: 1, method: "mainSpaceGet", params: {} }).method, "mainSpaceGet");
  assert.equal(validateRequest({ v: 1, id: 2, method: "mainSpaceSet", params: { delegation: "triage", defaultSubscribe: true } }).method, "mainSpaceSet");
  assert.throws(() => validateRequest({ v: 1, id: 3, method: "mainSpaceSet", params: { unknown: true } }), /Invalid/);
  assert.throws(() => validateRequest({ v: 1, id: 4, method: "mainSpaceGet", params: { extra: 1 } }), /Invalid/);
});
