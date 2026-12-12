import assert from "node:assert/strict";
import test from "node:test";
import { SessionManager } from "@earendil-works/pi-coding-agent";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { projectBranchPage } from "../../../src/sessions/history/project-branch-page.ts";
import { projectTurnOutline } from "../../../src/sessions/history/project-turn-outline.ts";
import { PEER_MESSAGE_CUSTOM_TYPE } from "../../../shared/session-messages/peer-message-constants.ts";
import { formatPeerMessages } from "../../../shared/session-messages/format-peer-messages.ts";
import { formatTaskInput } from "../../../shared/task-input/format-task-input.ts";

test("page boundary retains whole turns and a branch pivot drops the abandoned suffix", () => {
  const sessions = SessionManager.inMemory();
  const turn = (n) => [sessions.appendMessage({ role: "user", content: `question ${n}`, timestamp: n }), sessions.appendMessage(fauxAssistantMessage(`answer ${n}`))];
  const turns = Array.from({ length: 51 }, (_, n) => turn(n));
  const tail = projectBranchPage(sessions);
  assert.equal(tail.historyBefore, turns[1][0]);
  assert.deepEqual(tail.messageEntryIds, turns.slice(1).flat());
  assert.deepEqual(projectBranchPage(sessions, { before: tail.historyBefore }).messageEntryIds, turns[0]);
  sessions.branch(turns[1][1]);
  const alternate = turn(100);
  assert.deepEqual(projectBranchPage(sessions).messageEntryIds, [...turns[0], ...turns[1], ...alternate]);
});

test("throughEntryId backfills across page limits within byte budget and rejects invalid anchors", () => {
  const sessions = SessionManager.inMemory();
  const turns = Array.from({ length: 120 }, (_, n) => [
    sessions.appendMessage({ role: "user", content: `question ${n}`, timestamp: n }),
    sessions.appendMessage(fauxAssistantMessage(`answer ${n}`)),
  ]);
  const tail = projectBranchPage(sessions);
  assert.equal(tail.historyBefore, turns[70][0]);

  const toFive = projectBranchPage(sessions, { before: tail.historyBefore, throughEntryId: turns[5][0] });
  assert.equal(toFive.historyBefore, turns[5][0]);
  assert.deepEqual(toFive.messageEntryIds, turns.slice(5, 70).flat());

  const toStart = projectBranchPage(sessions, { before: toFive.historyBefore, throughEntryId: turns[0][0] });
  assert.equal(toStart.historyBefore, null);
  assert.deepEqual(toStart.messageEntryIds, turns.slice(0, 5).flat());

  const chunked = projectBranchPage(sessions, { before: tail.historyBefore, throughEntryId: turns[5][0] }, { bytes: 900, projectMessage: (m) => m });
  assert(chunked.messageEntryIds.length > 0 && chunked.messageEntryIds.length < turns.slice(5, 70).flat().length);
  assert.notEqual(chunked.historyBefore, null);

  assert.equal(projectBranchPage(sessions, { before: tail.historyBefore, throughEntryId: turns[70][0] }), null);
  assert.equal(projectBranchPage(sessions, { before: tail.historyBefore, throughEntryId: turns[5][1] }), null);
  assert.equal(projectBranchPage(sessions, { through: null, throughEntryId: turns[0][0] }), null);
  assert.equal(projectBranchPage(sessions, { throughEntryId: "missing" }), null);
});

test("projectTurnOutline skips tool results and thinking, caps previews, and caches by branch state", () => {
  const sessions = SessionManager.inMemory();
  const longPrompt = `${"问".repeat(55)}   tail`;
  const longReply = `${"答".repeat(125)}   tail`;
  const prompt = formatTaskInput(longPrompt, [{ type: "browser-upload", source: "browser" }], ['[prk-attachment path="/tmp/a.png"]']);
  const u1 = sessions.appendMessage({ role: "user", content: prompt, timestamp: 1 });
  sessions.appendMessage({ role: "assistant", content: [{ type: "thinking", thinking: "secret thought" }, { type: "text", text: "first step" }, { type: "toolCall", id: "c1", name: "bash", arguments: {} }], api: "openai", provider: "test", model: "m", usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } }, stopReason: "toolUse", timestamp: 2 });
  sessions.appendMessage({ role: "toolResult", toolCallId: "c1", toolName: "bash", content: [{ type: "text", text: "huge tool output" }], isError: false, timestamp: 3 });
  const a1 = sessions.appendMessage(fauxAssistantMessage(longReply));
  const peerBody = "peer task body";
  const u2 = sessions.appendCustomMessageEntry(PEER_MESSAGE_CUSTOM_TYPE, formatPeerMessages([{ sender: "s1", label: "w1", messageId: "m1", replyTo: "", expectReply: false, body: peerBody }]), true, { peers: [{ sender: "s1", messageId: "m1" }] });
  const a2 = sessions.appendMessage(fauxAssistantMessage("peer reply"));

  const outline = projectTurnOutline(sessions);
  assert.equal(outline, projectTurnOutline(sessions));
  assert.equal(outline.historyThrough, a2);
  assert.equal(outline.turns.length, 2);
  assert.equal(outline.turns[0].turn, 1);
  assert.equal(outline.turns[0].entryId, u1);
  assert.equal([...outline.turns[0].prompt].length, 50);
  assert(outline.turns[0].prompt.endsWith("…"));
  assert.equal([...outline.turns[0].response].length, 120);
  assert(outline.turns[0].response.endsWith("…"));
  assert.deepEqual(outline.turns[1], { turn: 2, entryId: u2, prompt: peerBody, response: "peer reply" });

  sessions.branch(a1);
  const branched = projectTurnOutline(sessions);
  assert.notEqual(branched, outline);
  assert.equal(branched.turns.length, 1);
});
