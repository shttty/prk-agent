import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage, fauxText, fauxThinking, fauxToolCall } from "@earendil-works/pi-ai";
import { SessionManager } from "@earendil-works/pi-coding-agent";
import { readSessionRecent } from "../../../src/gateway/derivation/read-session-recent.ts";

const user = (content) => ({ role: "user", content, timestamp: Date.now() });
const result = (toolCallId) => ({ role: "toolResult", toolCallId, toolName: "run", content: [fauxText("done")], isError: false, timestamp: Date.now() });

test("pages whole native entries through a compaction boundary and keeps every tool ID", () => {
  const history = SessionManager.inMemory();
  const first = history.appendMessage(user("Before compaction."));
  const call = fauxToolCall("run", { value: "🌨️".repeat(500) });
  const assistant = history.appendMessage(fauxAssistantMessage([fauxThinking("hidden"), fauxText("Running tool"), call]));
  const done = history.appendMessage(result(call.id));
  const latest = history.appendMessage(user("After compaction."));
  const compact = history.appendCompaction("summary", latest, 1_000);
  assert(!history.buildSessionContext().messages.some((message) => message.role === "toolResult"));

  const firstPage = readSessionRecent(history.getBranch(), 2, undefined, undefined, new Set([call.id]));
  assert.deepEqual(firstPage, { recent: [
    { role: "toolResult", entryId: done, toolCallId: call.id, toolName: "run", isError: false, text: "done" },
    { role: "user", entryId: latest, text: "After compaction." },
  ], nextBeforeEntryId: done });
  const secondPage = readSessionRecent(history.getBranch(), 1, firstPage.nextBeforeEntryId, undefined, new Set([call.id]));
  assert.equal(secondPage.nextBeforeEntryId, assistant);
  assert.deepEqual(secondPage.recent.map(({ entryId }) => entryId), [assistant, assistant]);
  assert.equal(secondPage.recent[0].text, "Running tool");
  assert.equal(secondPage.recent[1].toolCallId, call.id);
  assert.equal(secondPage.recent[1].status, undefined, "persisted result overrides pending status, even outside this page");
  assert.equal(secondPage.recent[1].truncated, true);
  assert.equal(Array.from(secondPage.recent[1].text).length, 600);
  assert(secondPage.recent[1].text.isWellFormed());
  assert.deepEqual(readSessionRecent(history.getBranch(), 6, assistant), { recent: [{ role: "user", entryId: first, text: "Before compaction." }] });
  assert.deepEqual(readSessionRecent(history.getBranch(), 2, compact), firstPage);
  assert.throws(() => readSessionRecent(history.getBranch(), 2, "unknown-anchor"), { code: "NOT_FOUND" });
});

test("marks running calls, omits streaming entry IDs, and reserves a durable cursor", () => {
  const history = SessionManager.inMemory();
  const userId = history.appendMessage(user("Start"));
  const liveCall = fauxToolCall("run", {});
  const running = new Set([liveCall.id]);
  const streaming = fauxAssistantMessage([fauxText("Visible partial reply"), liveCall]);
  const recent = readSessionRecent(history.getBranch(), 1, undefined, streaming, running);
  assert.deepEqual(recent.recent.map((item) => [item.role, item.entryId, item.toolCallId, item.status]), [
    ["user", userId, undefined, undefined], ["assistant", undefined, undefined, undefined], ["assistant", undefined, liveCall.id, "running"],
  ]);
  assert.equal(recent.nextBeforeEntryId, undefined);
  const persisted = history.appendMessage(streaming);
  const anchored = readSessionRecent(history.getBranch(), 2, undefined, undefined, running);
  assert.equal(anchored.nextBeforeEntryId, persisted);
  assert.equal(anchored.recent.at(-1).status, "running");
  assert.equal(anchored.recent.at(-1).entryId, persisted);

  const many = history.appendMessage(fauxAssistantMessage(Array.from({ length: 55 }, (_, i) => fauxText(`item ${i}`))));
  const capped = readSessionRecent(history.getBranch(), 50);
  assert.equal(capped.nextBeforeEntryId, many);
  assert.equal(capped.recent.length, 50);
  assert.equal(capped.recent[0].text, "item 5");
  assert.equal(capped.recent.at(-1).text, "item 54");
});
