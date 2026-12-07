import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { DEFAULT_LIMITS_OPTIONS } from "../../../src/config/limits/limits-options.ts";
import { loadSubscriptions } from "../../../src/gateway/session-subscriptions/storage/load-subscriptions.ts";
import { saveSubscriptions } from "../../../src/gateway/session-subscriptions/storage/save-subscriptions.ts";
import { readLastReply } from "../../../src/sessions/derivation/lifecycle/read-last-reply.ts";

test("subscription store accepts one exact record per pair and atomically replaces the complete table", (t) => {
  const root = mkdtempSync(join(tmpdir(), "prk-subs-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = join(root, "session-subscriptions.json");
  const load = () => loadSubscriptions(path, DEFAULT_LIMITS_OPTIONS);
  const entry = { subscriber: "main", target: "worker", events: ["idle", "kernel_exited"], createdAt: 1 };
  assert.deepEqual(load(), []);
  saveSubscriptions(path, [entry]);
  assert.deepEqual(load(), [entry]);
  saveSubscriptions(path, []);
  assert.deepEqual(JSON.parse(readFileSync(path)), []);
  assert.deepEqual(readdirSync(root), ["session-subscriptions.json"]);
  for (const invalid of [null, [entry, entry], [{ ...entry, pause: true }], [{ ...entry, target: "a/b" }],
    [{ ...entry, events: ["idle", "idle"] }], [{ ...entry, events: ["running"] }], [{ ...entry, events: [] }]]) {
    writeFileSync(path, JSON.stringify(invalid));
    assert.throws(load, /Invalid|Duplicate/);
  }
});

test("latest reply is confined to its user turn and preserves native entry and tool call IDs", () => {
  const user = (id) => ({ id, type: "message", message: { role: "user", content: id } });
  const assistant = (id, ...content) => ({ id, type: "message", message: { role: "assistant", content } });
  const text = (value) => ({ type: "text", text: value });
  const tool = (id) => ({ type: "toolCall", id, name: "shell", arguments: { private: "not copied" } });
  const reply = assistant("result", text("one"), { type: "thinking", thinking: "not copied" }, tool("id"), text("two"));
  const branch = [user("latest"), reply, assistant("tool-only", tool("t1"))];
  assert.deepEqual(readLastReply(branch), { lastReply: "onetwo", lastReplyTruncated: false, lastReplyEntryId: "result" });
  assert.deepEqual(readLastReply([...branch, user("new")]), { lastReply: null });
  assert.deepEqual(readLastReply([...branch, user("new"), assistant("new-agent", tool("t2"), tool("t3"))]),
    { lastReply: null, lastToolCall: { toolCallId: "t3", toolName: "shell" } });
  assert.deepEqual(readLastReply([user("long"), assistant("large", text("🦊".repeat(801)))]),
    { lastReply: `${"🦊".repeat(799)}…`, lastReplyTruncated: true, lastReplyEntryId: "large" });
});
