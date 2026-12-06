import assert from "node:assert/strict";
import test from "node:test";
import { projectMessage } from "../../../src/gateway/tool-content/projection/format-message.ts";

const options = { previewLines: 10, previewBytes: 1024, inputPreviewLines: 10, inputPreviewBytes: 1024 };

test("projectMessage strips backend-only diagnostics, thinkingSignature, and system sections", () => {
  const assistant = {
    role: "assistant",
    diagnostics: [{ type: "anthropic_input_transformations", details: { huge: "x".repeat(4096) } }],
    content: [
      { type: "thinking", thinking: "plan", thinkingSignature: "sig-blob" },
      { type: "text", text: "answer" },
    ],
    usage: { input: 10, output: 5, cacheRead: 100, cacheWrite: 0, totalTokens: 115 },
  };
  const projectedAssistant = projectMessage(assistant, options);
  assert.equal(Object.hasOwn(projectedAssistant, "diagnostics"), false);
  assert.deepEqual(projectedAssistant.content, [
    { type: "thinking", thinking: "plan" },
    { type: "text", text: "answer" },
  ]);
  assert.deepEqual(projectedAssistant.usage, assistant.usage);
  assert.equal(Object.hasOwn(assistant, "diagnostics"), true);
  assert.equal(assistant.content[0].thinkingSignature, "sig-blob");

  const system = { role: "system", content: "", sections: { addendum: "soul" }, timestamp: 1 };
  const projectedSystem = projectMessage(system, options);
  assert.equal(Object.hasOwn(projectedSystem, "sections"), false);
  assert.equal(projectedSystem.content, "");
  assert.equal(Object.hasOwn(system, "sections"), true);
});
