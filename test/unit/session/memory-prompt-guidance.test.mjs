import assert from "node:assert/strict";
import { test } from "node:test";
import { reviewPrompt } from "../../../src/sessions/memory-review/review-prompt.ts";
import { describeMemoryTool } from "../../../src/plugins/memory/tool-metadata.ts";

const layers = [
  { name: "control", description: "rules", soft: true, explicitOnly: true, review: false, limit: 4000 },
  { name: "memory", description: "durable notes", soft: false, explicitOnly: false, review: true, limit: 4000 },
  { name: "project", description: "project facts", soft: false, explicitOnly: false, review: true, limit: 4000 },
];

test("memory review prompt and tool description steer toward dynamic lookup rules instead of volatile paths", () => {
  const prompt = reviewPrompt(layers);
  assert.match(prompt, /resolve it dynamically/);
  assert.match(prompt, /narrowest writable layer/);
  assert.doesNotMatch(prompt, /control =/);

  const description = describeMemoryTool(layers);
  assert.match(description, /dynamic lookup rules/);
  assert.match(description, /Targets: control\(soft\), memory, project\./);
});
