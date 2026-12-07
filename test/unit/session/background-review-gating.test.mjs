import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fauxAssistantMessage, fauxProvider, fauxToolCall, getCurrentTools } from "@earendil-works/pi-ai";
import { MemoryStore } from "../../../src/sessions/memory/assemble-memory.ts";
import { createMemoryReview } from "../../../src/sessions/memory-review/assemble-memory-review.ts";
import { createLearningReview } from "../../../src/sessions/learning-review/assemble-learning-review.ts";
import { SkillLibrary } from "../../../src/sessions/skill-library/assemble-skill-library.ts";
import { ToolLibrary } from "../../../src/codemode/tool-library/assemble-tool-library.ts";
import { until } from "../../fixtures/until.mjs";

function fakeSession(sessionId, model, notices) {
  const listeners = new Set();
  return {
    model,
    thinkingLevel: "off",
    messages: [{ role: "user", content: "Run diagnostics", timestamp: 1 }],
    sessionManager: { getSessionId: () => sessionId },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    async sendCustomMessage(message) { notices.push(message); },
    emit(event) { for (const listener of [...listeners]) listener(event); },
  };
}

function runtimeFrom(responses) {
  const calls = [];
  const provider = fauxProvider({ provider: "verification", models: [{ id: "faux", reasoning: false, input: ["text"] }], tokensPerSecond: 100_000 });
  provider.setResponses(responses.map((fn) => (context, options) => {
    calls.push({ sessionId: options?.sessionId, cacheRetention: options?.cacheRetention, tools: getCurrentTools(context.messages).map((t) => t.name) });
    return fn(context, options);
  }));
  return { model: provider.getModel("faux"), runtime: { streamSimple: (model, context, options) => provider.provider.streamSimple(model, context, options) }, calls };
}

test("memory review skips disabled sessions and passes cacheRetention none when enabled", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "prk-mem-rev-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const store = new MemoryStore({ directory: root, enabled: true });
  const { model, runtime, calls } = runtimeFrom([() => fauxAssistantMessage("Nothing to save.")]);
  const notices = [];
  const session = fakeSession("sess-mem", model, notices);
  let enabled = false;
  const review = createMemoryReview(session, runtime, store, { sessionId: "sess-mem", instance: "box" }, { userTurns: 1, toolCalls: 1 }, () => enabled);

  review.input("interactive");
  session.emit({ type: "tool_execution_end", toolName: "bash" });
  session.emit({ type: "agent_settled", aborted: false });
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(calls.length, 0, "disabled memory capability must never trigger review");

  enabled = true;
  session.emit({ type: "tool_execution_end", toolName: "bash" });
  session.emit({ type: "agent_settled", aborted: false });
  await until(() => calls.length === 1, "enabled memory review runs");
  assert.equal(calls[0].sessionId, "sess-mem");
  assert.equal(calls[0].cacheRetention, "none");
  assert.deepEqual(calls[0].tools, ["memory"]);
  await review.close();
});

test("learning review gates tools by capability, writes staging skill/tool, and sends notice only on change", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "prk-learn-rev-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const skillLibrary = new SkillLibrary(root);
  const toolLibrary = new ToolLibrary(root);
  const silentDone = Promise.withResolvers();
  const { model, runtime, calls } = runtimeFrom([
    () => fauxAssistantMessage([fauxToolCall("skill_manage", {
      action: "create", name: "triage-logs", scope: "instance:box",
      description: "Inspect service logs for timeouts.", whenToUse: "When logs stall.",
      evidence: "Observed during triage.", procedure: ["Check journal."], pitfalls: [], verification: ["Confirm recovery."],
    })], { stopReason: "toolUse" }),
    () => fauxAssistantMessage("Saved skill."),
    () => fauxAssistantMessage([fauxToolCall("prk_library_save", {
      name: "split_pairs", source: "def split_pairs(text: str) -> list[str]:\n    return text.splitlines()",
      signature: "(text: str) -> list[str]", docstring: "Split text into lines.", imports: [], reason: "Reusable line parser",
    })], { stopReason: "toolUse" }),
    () => fauxAssistantMessage("Saved tool."),
    () => { silentDone.resolve(); return fauxAssistantMessage("Nothing to save."); },
  ]);
  const notices = [];
  const session = fakeSession("sess-learn", model, notices);
  let skillOn = true;
  let toolOn = false;
  const review = createLearningReview(session, runtime, { skillLibrary, toolLibrary }, { sessionId: "sess-learn", instance: "box", derived: false }, {
    skillEnabled: () => skillOn, skillReadEnabled: () => true, toolEnabled: () => toolOn, skills: () => [], reservedToolNames: () => ["bash"],
  }, { toolCalls: 2, reviewOnResult: true });

  session.emit({ type: "tool_execution_end", toolName: "bash" });
  session.emit({ type: "tool_execution_end", toolName: "bash" });
  session.emit({ type: "agent_settled", aborted: false });
  await until(() => notices.length === 1, "first learning notice emitted");
  assert.equal(calls[0].cacheRetention, "none");
  assert.deepEqual(calls[0].tools, ["skill_manage", "skill_read"]);
  assert.equal(skillLibrary.list().find((s) => s.name === "triage-logs")?.status, "staging");
  assert.equal(notices[0].customType, "learning-notice");

  skillOn = false;
  toolOn = true;
  session.emit({ type: "tool_execution_end", toolName: "kernel_code" });
  session.emit({ type: "tool_execution_end", toolName: "kernel_code" });
  session.emit({ type: "agent_settled", aborted: false });
  await until(() => notices.length === 2, "second learning notice emitted");
  assert.deepEqual(calls[2].tools, ["prk_library_save"]);
  assert.equal(toolLibrary.list().find((entry) => entry.name === "split_pairs")?.status, "staging");

  session.emit({ type: "tool_execution_end", toolName: "kernel_code" });
  session.emit({ type: "tool_execution_end", toolName: "kernel_code" });
  session.emit({ type: "agent_settled", aborted: false });
  await silentDone.promise;
  await review.close();
  assert.equal(notices.length, 2, "no notice when nothing is saved");
});

test("derived child result review runs detached at most once and survives temporary session close", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "prk-child-rev-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const toolLibrary = new ToolLibrary(root);
  const started = Promise.withResolvers();
  const gate = Promise.withResolvers();
  const { model, runtime, calls } = runtimeFrom([
    async () => {
      started.resolve();
      await gate.promise;
      return fauxAssistantMessage([fauxToolCall("prk_library_save", {
        name: "norm_key", source: "def norm_key(value: str) -> str:\n    return value.strip().lower()",
        signature: "(value: str) -> str", docstring: "Normalize key.", imports: [], reason: "Key normalization",
      })], { stopReason: "toolUse" });
    },
    () => fauxAssistantMessage("Saved."),
  ]);
  const notices = [];
  const session = fakeSession("child-1", model, notices);
  const shutdown = new AbortController();
  const review = createLearningReview(session, runtime, { toolLibrary }, { sessionId: "child-1", instance: "box", derived: true }, {
    skillEnabled: () => false, skillReadEnabled: () => false, toolEnabled: () => true, skills: () => [], reservedToolNames: () => [],
  }, { toolCalls: 40, reviewOnResult: true, detachedSignal: shutdown.signal });

  session.emit({ type: "tool_execution_end", toolName: "kernel_code" });
  review.resultSubmitted();
  session.emit({ type: "tool_execution_end", toolName: "session_result" });
  session.emit({ type: "agent_settled", aborted: false });
  await review.close();
  await started.promise;
  assert.equal(calls.length, 1);
  assert.equal(calls[0].cacheRetention, "none");
  gate.resolve();
  await until(() => toolLibrary.list().find((entry) => entry.name === "norm_key")?.status === "staging", "detached tool saved");
  assert.equal(notices.length, 0, "closed temporary session does not attempt sendCustomMessage");
});
