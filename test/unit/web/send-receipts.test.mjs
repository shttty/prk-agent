import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSendReceipts } from "../../../web/workbench/session-storage/sanitizing/normalize-send-receipts.ts";

const send = {
  status: "unknown", text: "hi", streamId: "p:h", error: "发送超时，状态未明", unconfirmable: true,
  optimistic: {
    sentAt: 1, mode: "plain",
    attachments: [{ id: "a", name: "image", type: "image/png", size: 12, loaded: 12, path: "/uploads/image" }],
    references: [{ type: "session", source: "a", name: "Name" }],
  },
};

test("saved failed and unknown messages retain sources and retry mode, not unvalidated data", () => {
  const { unconfirmable, ...content } = send;
  const failed = { ...content, status: "failed", streamId: null };
  const receipts = normalizeSendReceipts([
    ["a", { ...send, extra: 1 }], ["b", failed], ["c", { ...send, text: 3 }],
    ["d", { ...send, status: "sending" }], ["e", { ...send, streamId: undefined }], "junk",
  ]);
  assert.deepEqual(receipts, [["a", send], ["b", failed]]);
  assert.equal(normalizeSendReceipts([["f", { ...content, streamId: null }]])[0][1].unconfirmable, unconfirmable);
});
