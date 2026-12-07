import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePrkConfig } from "../../../src/config/document/parse-prk-config.ts";
import { validateToolSource } from "../../../src/sessions/learning-review/validate-tool-source.ts";
import { learningReviewPrompt } from "../../../src/sessions/learning-review/review-prompt.ts";

test("learning config parses defaults, valid review settings, and rejects invalid values", () => {
  const defaults = parsePrkConfig({});
  assert.deepEqual(defaults.learning, { autoTools: true, autoSkills: true, review: true, reviewToolCalls: 40, reviewOnResult: true });

  const custom = parsePrkConfig({ learning: { autoTools: false, reviewToolCalls: 60, reviewOnResult: false } });
  assert.deepEqual(custom.learning, { autoTools: false, autoSkills: true, review: true, reviewToolCalls: 60, reviewOnResult: false });

  assert.throws(() => parsePrkConfig({ learning: { reviewToolCalls: 0 } }), /safe integer/);
  assert.throws(() => parsePrkConfig({ learning: { unknownKey: true } }), /unsupported learning\.unknownKey/);
});

test("validateToolSource accepts clean synchronous functions and rejects malformed or conflicting code", () => {
  const valid = validateToolSource({
    name: "parse_kv",
    source: [
      'def parse_kv(',
      '    text: str,',
      '    sep: str = "#",  # inline comment after string literal',
      ') -> dict[str, str]:',
      '    """Parse key-value lines.',
      'unindented line inside docstring',
      '    """',
      '    return dict(line.split(sep, 1) for line in text.splitlines() if sep in line)',
    ].join("\n"),
    signature: '(text: str, sep: str = "#") -> dict[str, str]',
    docstring: "Parse key-value lines.",
    imports: ["from __future__ import annotations", "import re"],
    reason: "Parse structured config text across tasks",
  }, ["custom_helper"]);
  assert.equal(valid.name, "parse_kv");
  assert.deepEqual(valid.imports, ["from __future__ import annotations", "import re"]);

  const base = {
    name: "helper_fn",
    source: "def helper_fn(x: int) -> int:\n    return x + 1",
    signature: "(x: int) -> int",
    docstring: "Increment an integer.",
    imports: [],
    reason: "Reusable math helper",
  };
  assert.throws(() => validateToolSource({ ...base, name: "bash" }), /preinstalled kernel helper/);
  assert.throws(() => validateToolSource({ ...base, name: "custom_helper" }, ["custom_helper"]), /preinstalled kernel helper/);
  assert.throws(() => validateToolSource({ ...base, source: "async def helper_fn(x):\n    return x" }), /synchronous/);
  assert.throws(() => validateToolSource({ ...base, source: "@tool\ndef helper_fn(x):\n    return x" }), /decorators/);
  assert.throws(() => validateToolSource({ ...base, source: "def other_fn(x):\n    return x" }), /def helper_fn/);
  assert.throws(() => validateToolSource({ ...base, source: "def helper_fn(x):\n    return x\nEXTRA = 1" }), /single top-level/);
  assert.throws(() => validateToolSource({ ...base, imports: ["import os; os.system('id')"] }), /Invalid import/);
  assert.throws(() => validateToolSource({ ...base, docstring: "   " }), /docstring/);
  assert.throws(() => validateToolSource({ ...base, signature: "bad" }), /signature/);
});

test("learningReviewPrompt reflects only enabled capabilities and never exposes memory writes", () => {
  const scope = { sessionId: "s1", instance: "box", project: "proj-1", derived: false };
  const skillOnly = learningReviewPrompt({ scope, skillEnabled: true, toolEnabled: false });
  assert.match(skillOnly, /skill_manage/);
  assert.match(skillOnly, /instance:box/);
  assert.match(skillOnly, /project:proj-1/);
  assert.doesNotMatch(skillOnly, /prk_library_save/);
  assert.match(skillOnly, /memory is not editable/);

  const toolOnly = learningReviewPrompt({ scope, skillEnabled: false, toolEnabled: true });
  assert.match(toolOnly, /prk_library_save/);
  assert.doesNotMatch(toolOnly, /skill_manage/);
});
