import assert from "node:assert/strict";
import test from "node:test";
import { pendingUserMessages } from "../../../web/chat/conversation/messages/pending-user-messages.js";

const optimistic = { sentAt: 1, attachments: [], references: [], mode: "auto" };
const shown = (entries, snapshot) => pendingUserMessages(new Map(entries), snapshot).map((message) => message.metadata.custom.requestId);
const operation = { operationId: "op", startedAt: 1_000, state: "running", requestIds: ["a", "b"] };
const user = (timestamp) => ({ role: "user", content: "rewritten by the Gateway", timestamp });

test("a send shows until the SDK records it, matched by request and operation, never by text", () => {
  assert.deepEqual(shown([["a", { status: "sending", text: "hi", streamId: "s", optimistic }]], { messages: [] }), ["a"]);
  // Control input and transport-only receipts never show.
  assert.deepEqual(shown([["a", { status: "sending", text: "/model", streamId: "s" }]], { messages: [] }), []);
  const accepted = (id) => [id, { status: "accepted", text: "hi", streamId: "s", operationId: "op", optimistic }];
  // Accepted before the snapshot names its operation: still on show.
  assert.deepEqual(shown([accepted("a")], { messages: [] }), ["a"]);
  // The opening prompt gives way once a user message stamped after the operation start is in the history.
  assert.deepEqual(shown([accepted("a")], { operation, messages: [user(999)] }), ["a"]);
  assert.deepEqual(shown([accepted("a")], { operation, messages: [user(999), user(1_000)] }), []);
  // A queued send belongs to the SDK queue as soon as it joins the operation.
  assert.deepEqual(shown([accepted("b")], { operation, messages: [] }), []);
});


test("pending and unsuccessful sends keep their content, status and sources in the bubble", () => {
  const metadata = { ...optimistic, attachments: [{ id: "a1", name: "example.png", type: "image/png", size: 1, loaded: 1, path: "/upload/example.png" }], references: [{ type: "session", source: "note" }] };
  for (const status of ["sending", "unknown", "failed"]) {
    const [message] = pendingUserMessages(new Map([["id", { status, text: "hi", streamId: "s", optimistic: metadata, error: "link lost" }]]), null);
    assert.equal(message.metadata.custom.sendState, status);
    assert.equal(message.metadata.custom.sendError, "link lost");
    assert.deepEqual(message.metadata.custom.attachments.map(({ path }) => path), ["/upload/example.png"]);
    assert.deepEqual(message.metadata.custom.references, metadata.references);
    assert.equal(message.createdAt.getTime(), 1);
  }
});


test("an attachment-only failed bubble has copyable contents", () => {
  const [message] = pendingUserMessages(new Map([["id", {
    status: "failed", text: "", streamId: "s", optimistic: { ...optimistic, attachments: [{ id: "a1", name: "file.png", type: "image/png", size: 1, loaded: 1, path: "/upload/file.png" }] },
  }]]), null);
  assert.equal(message.metadata.custom.copyText, "/upload/file.png");
});
