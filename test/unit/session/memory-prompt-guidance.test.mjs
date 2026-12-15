import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fauxAssistantMessage, fauxProvider, fauxToolCall } from "@earendil-works/pi-ai";
import { reviewPrompt } from "../../../src/sessions/memory-review/review-prompt.ts";
import { createMemoryReview } from "../../../src/sessions/memory-review/assemble-memory-review.ts";
import { MemoryStore } from "../../../src/sessions/memory/assemble-memory.ts";
import { renderMemory } from "../../../src/plugins/memory/prompt/render.ts";
import { describeMemoryTool } from "../../../src/plugins/memory/tool-metadata.ts";
import { until } from "../../fixtures/until.mjs";

const layers = [
  { name: "control", description: "rules", soft: true, explicitOnly: true, review: false, limit: 4000 },
  { name: "memory", description: "durable notes", soft: false, explicitOnly: false, review: true, limit: 4000 },
  { name: "project", description: "project facts", soft: false, explicitOnly: false, review: true, limit: 4000 },
];

const writableControlLayers = [
  { name: "control", description: "standing rules", soft: true, explicitOnly: true, review: true, limit: 4000 },
  { name: "user", description: "user preferences", soft: false, explicitOnly: false, review: true, limit: 4000 },
  { name: "memory", description: "durable notes", soft: false, explicitOnly: false, review: true, limit: 4000 },
  { name: "project", description: "project facts", soft: false, explicitOnly: false, review: true, limit: 4000 },
];

function extractText(message) {
  return typeof message?.content === "string"
    ? message.content
    : (message?.content ?? []).filter((part) => part.type === "text").map((part) => part.text).join("\n");
}

test("memory system section requires saving future workflow commitments in the same turn and stays stable", () => {
  assert.equal(renderMemory(["bash"], writableControlLayers), "");
  const first = renderMemory(["memory"], writableControlLayers);
  const second = renderMemory(["memory"], writableControlLayers);
  assert.equal(first, second);
  assert.match(first, /future behavior or workflow change/i);
  assert.match(first, /same turn/);
  assert.match(first, /commit only to what you saved/i);
});

test("memory review prompt and tool description steer toward dynamic lookup rules, commitment audits and explicit-layer boundaries", () => {
  const prompt = reviewPrompt(layers);
  assert.match(prompt, /resolve it dynamically/);
  assert.match(prompt, /narrowest writable layer/);
  assert.match(prompt, /commitments to change future behavior or workflow/i);
  assert.match(prompt, /leave saved ones as they are/i);
  assert.doesNotMatch(prompt, /control =/);
  assert.doesNotMatch(prompt, /Write to control only/);

  const withControl = reviewPrompt(writableControlLayers, "PROJECT\nExisting commitment");
  assert.match(withControl, /Write to control only when the user explicitly set or changed a standing rule/);
  assert.match(withControl, /Current saved memory snapshot on disk/);
  assert.match(withControl, /Existing commitment/);

  const description = describeMemoryTool(layers);
  assert.match(description, /for versioned paths, record the lookup rule/);
  assert.match(description, /Targets: control\(soft\), memory, project\./);
});

test("memory review saves an unsaved commitment from assistant replies and skips duplicating it on later reviews", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "prk-commit-rev-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const store = new MemoryStore({ directory: root, enabled: true });
  const commitment = "Batch non-urgent status notifications into one daily digest.";
  const prompts = [];
  const provider = fauxProvider({ provider: "verification", models: [{ id: "faux", reasoning: false, input: ["text"] }], tokensPerSecond: 100_000 });
  provider.setResponses([
    (context) => {
      const prompt = extractText(context.messages.at(-1));
      prompts.push(prompt);
      assert.match(prompt, /Required check: scan assistant replies for commitments/);
      assert.ok(!prompt.includes(commitment), "unsaved commitment should not yet appear in disk snapshot");
      return fauxAssistantMessage([fauxToolCall("memory", {
        operations: [{ target: "project", action: "add", content: commitment }],
      })], { stopReason: "toolUse" });
    },
    () => fauxAssistantMessage("Saved missing commitment."),
    (context) => {
      const prompt = extractText(context.messages.at(-1));
      prompts.push(prompt);
      assert.ok(prompt.includes(commitment), "later review receives current disk memory so already-saved commitments are visible");
      return fauxAssistantMessage("Nothing to save.");
    },
  ]);

  const listeners = new Set();
  const notices = [];
  const session = {
    model: provider.getModel("faux"),
    thinkingLevel: "off",
    messages: [
      { role: "user", content: "Please stop sending separate alerts for every minor status change.", timestamp: 1 },
      { role: "assistant", content: [{ type: "text", text: "From now on I will batch non-urgent status notifications into one daily digest." }], timestamp: 2 },
    ],
    sessionManager: { getSessionId: () => "sess-commit" },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    async sendCustomMessage(message) { notices.push(message); },
    emit(event) { for (const listener of [...listeners]) listener(event); },
  };
  const runtime = { streamSimple: (model, context, options) => provider.provider.streamSimple(model, context, options) };
  const review = createMemoryReview(
    session,
    runtime,
    store,
    { sessionId: "sess-commit", instance: "box", project: "sample-project" },
    { userTurns: 1, toolCalls: 1 },
    () => true,
  );

  // First review: unsaved commitment is persisted to the project layer.
  review.input("interactive");
  session.emit({ type: "agent_settled", aborted: false });
  await until(() => notices.length === 1, "first review writes missing commitment and sends notice");
  assert.equal(notices[0].customType, "memory-notice");
  const afterFirst = store.render({ instance: "box", project: "sample-project" });
  assert.equal(afterFirst.split(commitment).length - 1, 1);

  // Second review: disk snapshot already contains the commitment; review exits without duplicating it.
  review.input("interactive");
  session.emit({ type: "agent_settled", aborted: false });
  await until(() => prompts.length === 2, "second review runs with updated disk snapshot");
  await review.close();
  assert.equal(notices.length, 1, "already-saved commitment must not emit a duplicate write");
  assert.equal(store.render({ instance: "box", project: "sample-project" }).split(commitment).length - 1, 1);

  // Storage layer also deterministically rejects an exact duplicate add.
  assert.throws(
    () => store.apply({ operations: [{ target: "project", action: "add", content: commitment }] }, { sessionId: "sess-commit", instance: "box", project: "sample-project", source: "review" }),
    /already exists/,
  );
});
