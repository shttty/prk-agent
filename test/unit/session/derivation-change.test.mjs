import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePrkConfig } from "../../../src/config/document/parse-prk-config.ts";
import { DEFAULT_DELEGATION_POLICIES } from "../../../src/config/session/delegation-levels.ts";
import { parseDerivationChange } from "../../../src/config/derivation/parse-change.ts";

test("a derivation settings change carries exactly the derivation table and one global delegation level", () => {
  for (const level of ["gated", "restrained", "eager", "always"]) {
    const change = parseDerivationChange({ derivation: { maxDepth: 2 }, delegation: level });
    assert.equal(change.delegation, level);
    assert.equal(change.derivation.maxDepth, 2);
    assert.deepEqual({ ...change.derivation.delegationPolicies }, DEFAULT_DELEGATION_POLICIES);
    assert.deepEqual(Object.keys(change.derivation.roles).sort(), ["small", "task"]);
  }
  for (const delegation of [undefined, "", "auto", null, 1]) {
    assert.throws(() => parseDerivationChange({ derivation: {}, delegation }), /delegation must reference a configured delegation policy/);
  }
  for (const bad of [null, [], { delegation: "eager" }, { derivation: [], delegation: "eager" }, { derivation: {}, delegation: "eager", extra: true }]) {
    assert.throws(() => parseDerivationChange(bad), /exactly \{derivation: object, delegation\}/);
  }
  assert.throws(() => parseDerivationChange({ derivation: { maxDepth: 11 }, delegation: "eager" }), /maxDepth must be an integer from 1 to 10/);
});

test("custom policy IDs resolve in session and role settings; built-ins merge field by field", () => {
  const scout = { prompt: "Use scouts.", spawns: ["scout"] };
  const derivation = {
    roles: { scout: { delegation: "scout" } },
    delegationPolicies: { scout, eager: { description: "自定义", spawns: [] } },
  };
  const { delegation, derivation: resolved } = parseDerivationChange({ derivation, delegation: "scout" });
  assert.equal(delegation, "scout");
  assert.equal(resolved.roles.scout.delegation, "scout");
  assert.deepEqual(resolved.delegationPolicies.scout, scout);
  assert.deepEqual(resolved.delegationPolicies.eager, { ...DEFAULT_DELEGATION_POLICIES.eager, description: "自定义", spawns: [] });
  assert.equal(parsePrkConfig({ derivation, session: { delegation: "scout" } }).session.delegation, "scout");
  assert.equal(parsePrkConfig({ session: { delegation: "always" } }).session.delegation, "always");
  for (const id of ["scout", "toString"]) assert.throws(() => parsePrkConfig({ session: { delegation: id } }), /session.delegation must reference/);
  assert.throws(() => parseDerivationChange({ derivation: { roles: derivation.roles }, delegation: "always" }), /role "scout" delegation must reference/);
  assert.throws(() => parseDerivationChange({ derivation: { delegationPolicies: { scout } }, delegation: "scout" }), /delegationPolicies.scout.spawns references unknown role "scout"/);
});

test("delegation policies reject empty IDs, invalid fields and missing custom prompts", () => {
  for (const [delegationPolicies, expected] of [
    [{ " ": { prompt: "Apply" } }, /IDs must not be empty/],
    [{ always: { prompt: " " } }, /always.prompt must be a non-empty string/],
    [{ custom: { description: "No prompt" } }, /custom.prompt must be a non-empty string/],
    [{ eager: { unsupported: false } }, /eager contains an unsupported field/],
    [{ eager: { description: 1 } }, /eager.description must be a string/],
    [{ eager: { spawns: "task" } }, /eager.spawns must be a list/],
    [{ eager: { spawns: [1] } }, /eager.spawns must be a list/],
  ]) assert.throws(() => parseDerivationChange({ derivation: { delegationPolicies }, delegation: "eager" }), expected);
});
