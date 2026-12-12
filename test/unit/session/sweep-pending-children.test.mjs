import assert from "node:assert/strict";
import test from "node:test";
import { SessionManager } from "@earendil-works/pi-coding-agent";
import { fauxAssistantMessage, fauxText, fauxThinking, fauxToolCall } from "@earendil-works/pi-ai";
import { readPendingChild } from "../../../src/gateway/derivation/read-pending-child.ts";
import { DERIVED_SESSION_TYPE } from "../../../src/plugins/sessions/derivation-protocol.ts";
import { readLastReply } from "../../../src/sessions/derivation/lifecycle/read-last-reply.ts";

test("recovery selects abnormal states and new execution in the native branch", () => {
  const manager = SessionManager.inMemory();
  const sessionId = manager.getSessionId();
  const snapshot = { sessionId, label: "Child", state: "idle" };
  const current = { owner: "parent" };
  const pending = (extra, derived = current) => readPendingChild({ ...snapshot, ...extra }, derived, manager);
  const turn = (content) => manager.appendMessage({ role: "user", content, timestamp: Date.now() });
  assert.equal(pending(), undefined);
  assert.equal(pending({ state: "closed" }).reason, "closed");
  assert.equal(pending({ state: "unavailable" }).reason, "unavailable");
  assert.equal(pending({ state: "running", blocked: true }).reason, "blocked");
  assert.equal(pending({ stopped: true }).reason, "stopped");
  for (const state of ["failed", "unavailable"]) assert.equal(pending({ kernel: { state } }).reason, "kernel_exited");
  turn("Queued input only");
  assert.equal(pending(), undefined);
  manager.appendMessage(fauxAssistantMessage(fauxToolCall("read", {})));
  assert.equal(pending({ state: "running" }), undefined);
  assert.deepEqual(pending({ state: "sleeping" }), {
    sessionId, sessionName: "Child", state: "sleeping", reason: "idle_without_result", hasResult: false,
  });

  const delivered = { ...current, sessionId, result: { id: "result", summary: "Prior result" } };
  const receipt = manager.appendCustomEntry(DERIVED_SESSION_TYPE, delivered);
  assert.equal(pending({}, delivered), undefined);
  turn("Return to the task");
  manager.appendMessage(fauxAssistantMessage("New work"));
  assert.deepEqual(pending({}, delivered), {
    sessionId, sessionName: "Child", state: "idle", reason: "idle_without_result", hasResult: true, summary: "New work",
  });
  manager.branch(receipt);
  assert.equal(pending({}, delivered), undefined, "abandoned branch is not used for recovery");
});

test("last reply is scoped to the last user and falls back to the most recent call", () => {
  const manager = SessionManager.inMemory();
  manager.appendMessage({ role: "user", content: "first turn", timestamp: Date.now() });
  const mixed = manager.appendMessage(fauxAssistantMessage([
    fauxText("one"), fauxThinking("not copied"), fauxToolCall("shell", { private: "not copied" }), fauxText("two"),
  ]));
  manager.appendMessage(fauxAssistantMessage(fauxToolCall("read", {})));
  assert.deepEqual(readLastReply(manager.getBranch()), { lastReply: "onetwo", lastReplyTruncated: false, lastReplyEntryId: mixed });
  manager.appendMessage({ role: "user", content: "current turn", timestamp: Date.now() });
  assert.deepEqual(readLastReply(manager.getBranch()), { lastReply: null });
  const reply = manager.appendMessage(fauxAssistantMessage("😼".repeat(801)));
  manager.appendMessage(fauxAssistantMessage(fauxToolCall("read", {})));
  assert.deepEqual(readLastReply(manager.getBranch()), { lastReply: `${"😼".repeat(799)}…`, lastReplyTruncated: true, lastReplyEntryId: reply });
  manager.appendMessage({ role: "user", content: "next turn", timestamp: Date.now() });
  const first = fauxToolCall("read", {});
  manager.appendMessage(fauxAssistantMessage(first));
  assert.deepEqual(readLastReply(manager.getBranch()), { lastReply: null, lastToolCall: { toolName: "read", toolCallId: first.id } });
  const call = fauxToolCall("grep", { private: "not copied" });
  manager.appendMessage(fauxAssistantMessage([fauxToolCall("read", {}), call]));
  assert.deepEqual(readLastReply(manager.getBranch()), { lastReply: null, lastToolCall: { toolName: "grep", toolCallId: call.id } });
});
