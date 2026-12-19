import assert from "node:assert/strict";
import { test } from "node:test";
import { renderMemory } from "../../../src/plugins/memory/prompt/render.ts";

const writableControlLayers = [
  { path: "/test", name: "control", description: "standing rules", soft: true, explicitOnly: true, review: true, limit: 4000 },
  { path: "/test", name: "user", description: "user preferences", soft: false, explicitOnly: false, review: true, limit: 4000 },
  { path: "/test", name: "memory", description: "durable notes", soft: false, explicitOnly: false, review: true, limit: 4000 },
  { path: "/test", name: "project", description: "project facts", soft: false, explicitOnly: false, review: true, limit: 4000 },
];

test("memory system section requires saving future workflow commitments in the same turn and stays stable", () => {
  assert.equal(renderMemory(["bash"], writableControlLayers), "");
  const first = renderMemory(["memory"], writableControlLayers);
  const second = renderMemory(["memory"], writableControlLayers);
  assert.equal(first, second);
  assert.match(first, /future behavior or workflow change/i);
  assert.match(first, /same turn/);
  assert.match(first, /commit only to what you saved/i);
});
