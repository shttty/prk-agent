import assert from "node:assert/strict";
import { test } from "node:test";
import { parseDerivationChange } from "../../../src/config/derivation/parse-change.ts";

test("a derivation settings change carries exactly the derivation table and one global delegation level", () => {
  for (const level of ["gated", "restrained", "eager"]) {
    const change = parseDerivationChange({ derivation: { maxDepth: 2 }, delegation: level });
    assert.equal(change.delegation, level);
    assert.equal(change.derivation.maxDepth, 2);
    assert.deepEqual(Object.keys(change.derivation.roles).sort(), ["small", "task"]);
  }
  for (const delegation of [undefined, "", "auto", null, 1]) {
    assert.throws(() => parseDerivationChange({ derivation: {}, delegation }), /delegation must be gated, restrained, or eager/);
  }
  for (const bad of [null, [], { delegation: "eager" }, { derivation: [], delegation: "eager" }, { derivation: {}, delegation: "eager", extra: true }]) {
    assert.throws(() => parseDerivationChange(bad), /exactly \{derivation: object, delegation\}/);
  }
  assert.throws(() => parseDerivationChange({ derivation: { maxDepth: 11 }, delegation: "eager" }), /maxDepth must be an integer from 1 to 10/);
});
