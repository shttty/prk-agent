import assert from "node:assert/strict";
import test from "node:test";
import { formatAttachmentReferences } from "../../../shared/attachment-references/format-attachment-references.ts";
import { splitAttachmentReferences } from "../../../shared/attachment-references/split-attachment-references.ts";
import { attachmentView } from "../../../web/chat/conversation/messages/attachment-view.ts";

test("attachment lines round-trip and only the exact PRK format counts", () => {
  const paths = ["/u/files/a/shot one.PNG", '/u/files/b/say "hi".log'];
  const message = formatAttachmentReferences("look", paths);
  assert.equal(message, 'look\n\n[prk-attachment path="/u/files/a/shot one.PNG"]\n[prk-attachment path="/u/files/b/say \\"hi\\".log"]');
  assert.deepEqual(splitAttachmentReferences(message), { text: "look", paths });
  assert.equal(formatAttachmentReferences("", paths.slice(0, 1)), '[prk-attachment path="/u/files/a/shot one.PNG"]');
  for (const text of [' [prk-attachment path="/x.png"]', '[prk-attachment path="x.png"]', '[prk-attachment path=/x.png]', 'see [prk-attachment path="/x.png"]', '[prk-attachment path="/x\\q.png"]']) {
    assert.deepEqual(splitAttachmentReferences(text), { text, paths: [] });
  }
  assert.deepEqual(paths.map(attachmentView).map(({ name, image }) => [name, image]), [["shot one.PNG", true], ['say "hi".log', false]]);
});
