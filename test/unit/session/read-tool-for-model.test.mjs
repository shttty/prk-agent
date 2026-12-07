import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-ai";
import { SessionManager } from "@earendil-works/pi-coding-agent";
import { readToolForModel } from "../../../src/gateway/derivation/read-tool-for-model.ts";

const image = (data) => ({ type: "image", mimeType: "image/png", data });

function fixture() {
  const history = SessionManager.inMemory();
  const stored = { manager: history, sessionId: "session", sleeping: true };
  const collection = new Map();
  const ctx = { methods: { storedSession: () => stored }, host: { collection } };
  const read = (toolCallId, options) => readToolForModel(ctx, stored.sessionId, { sessionId: stored.sessionId, toolCallId, ...options });
  const append = (call, content, details = {}, isError = false) => {
    history.appendMessage(fauxAssistantMessage(call));
    history.appendMessage({ role: "toolResult", toolCallId: call.id, toolName: call.name, content, details, isError, timestamp: Date.now() });
  };
  return { stored, collection, read, append };
}

test("paginates each part in Unicode code points and counts formatted UTF-8 bytes", () => {
  const { read, append } = fixture();
  const args = { path: "📂".repeat(16_002) };
  const call = fauxToolCall("demo", args);
  const argsText = JSON.stringify(args, null, 2);
  const resultText = "🟢".repeat(16_001) + "end";
  append(call, [fauxText(resultText), image("AAAA")]);
  for (const [part, text] of Object.entries({ args: argsText, result: resultText, both: `=== arguments ===
${argsText}

=== result ===
${resultText}` })) {
    const points = Array.from(text);
    const first = read(call.id, { part });
    assert.equal(first.nextOffset, 16_000);
    assert.equal(first.totalChars, points.length);
    assert.equal(first.status, "completed");
    assert.equal(first.text, points.slice(0, 16_000).join(""));
    assert.deepEqual(first.images, part === "args" ? undefined : [image("AAAA")]);
    assert.equal(first.argsBytes, part === "result" ? undefined : Buffer.byteLength(argsText));
    assert.equal(first.resultBytes, part === "args" ? undefined : Buffer.byteLength(resultText));
    let offset = first.nextOffset;
    let recovered = first.text;
    while (offset !== undefined) {
      const page = read(call.id, { part, offset });
      assert.equal(page.images, undefined);
      assert.equal(page.imagesOmitted, undefined);
      recovered += page.text;
      offset = page.nextOffset;
    }
    assert.equal(recovered, text);
    assert.equal(read(call.id, { part, offset: points.length }).text, "");
  }
});

test("enforces both image budgets and shows arguments errors and structured failure details without image data", () => {
  const { read, append } = fixture();
  const call = { ...fauxToolCall("demo", {}), argumentsError: "broken JSON" };
  const full = image("A".repeat(1024 * 1024));
  append(call, [fauxText("error message"), image(full.data + "AAAA"), full, image("BBBB")], { interrupted: true, sample: image("CCCC") }, true);
  const result = read(call.id);
  assert.deepEqual(result.images, [full]);
  assert.equal(result.imagesOmitted, 2);
  assert.equal(result.hasArgumentsError, true);
  assert.equal(result.isError, true);
  assert.equal(result.status, "error");
  assert.match(result.text, /\[argumentsError\] broken JSON\n\{\}/);
  assert.match(result.text, /error message\n\n\[details\] \{"interrupted":true,/);
  assert.doesNotMatch(result.text, /AAAA|BBBB|CCCC/);
  assert.throws(() => read("missing-id"), { code: "NOT_FOUND" });

  const many = fauxToolCall("demo", {});
  append(many, Array.from({ length: 10 }, () => image("AAAA")), { outcome: "ok" });
  const output = read(many.id, { part: "result" });
  assert.equal(output.text, '[details] {"outcome":"ok"}');
  assert.equal(output.images.length, 8);
  assert.equal(output.imagesOmitted, 2);
});

test("uses runtime authority and returns live fallback output only until persistence catches up", () => {
  const { stored, collection, read } = fixture();
  const history = SessionManager.inMemory();
  const call = fauxToolCall("demo", { streamed: true });
  const state = { streamingMessage: fauxAssistantMessage(call), pendingToolCalls: new Set([call.id]) };
  stored.sleeping = false;
  collection.set(stored.sessionId, { session: { sessionId: stored.sessionId, sessionManager: history, state }, extensionUi: {
    toolExecution: () => ({ toolName: call.name, args: { observed: true }, partial: true, isError: false, result: { content: [fauxText("partial")], details: {} } }),
  } });
  const running = read(call.id);
  assert.equal(running.status, "running");
  assert.match(running.text, /"streamed": true/);
  assert.match(running.text, /partial/);
  state.streamingMessage = undefined;
  history.appendMessage(fauxAssistantMessage(call));
  history.appendMessage({ role: "toolResult", toolCallId: call.id, toolName: call.name, content: [fauxText("saved")], isError: false, timestamp: Date.now() });
  assert.equal(read(call.id, { part: "result" }).status, "completed");
  assert.equal(read(call.id, { part: "result" }).text, "saved");
});
