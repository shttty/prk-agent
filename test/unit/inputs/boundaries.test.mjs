import assert from "node:assert/strict";
import test from "node:test";
import { parseInstanceConfig } from "../../../src/config/execution-target/parse-instance-config.ts";
import { validateRequest } from "../../../src/gateway/wire/validate-request.ts";
import { composerMode } from "../../../web/chat/composer/composer-mode.js";
import { commandLine } from "../../../src/workspace/model-terminals/commands/command-line.ts";
import { projectToolDetails } from "../../../src/gateway/tool-content/format-details.ts";

test("instance routing identity is id; the legacy name and mixed form are rejected", () => {
  const fields = { local: true, label: "Workbench", cwd: "/work" };
  assert.equal(parseInstanceConfig([{ ...fields, id: "fixture" }])[0].kernel.target, "fixture");
  for (const target of [{ ...fields, name: "fixture" }, { ...fields, id: "fixture", name: "fixture" }]) {
    assert.throws(() => parseInstanceConfig([target]), /replace the removed name field with id/);
  }
});

test("an uploaded attachment alone is a draft, one still uploading is not, and a blank send is invalid", () => {
  const uploaded = { id: "a", name: "pixel.png", type: "image/png", size: 1, loaded: 1, path: "/u/files/x/pixel.png" };
  const input = { normalizedComposerText: "", candidateOptions: [], composerText: "", queue: "followUp" };
  assert.equal(composerMode({ ...input, attachments: [] }).hasDraft, false);
  assert.equal(composerMode({ ...input, attachments: [uploaded] }).hasDraft, true);
  assert.equal(composerMode({ ...input, composerText: "look", attachments: [uploaded, { ...uploaded, id: "b", loaded: 0, path: undefined }] }).hasDraft, false);
  const send = { v: 1, id: 1, method: "send", params: { sessionId: "s", requestId: "r", message: "" } };
  assert.throws(() => validateRequest(send), /invalid/i);
  assert.throws(() => validateRequest({ ...send, params: { ...send.params, message: "x", attachments: [] } }), /invalid/i);
  const valid = { ...send, params: { ...send.params, message: '[prk-attachment path="/u/files/x/pixel.png"]' } };
  assert.deepEqual(validateRequest(valid), valid);
});

test("model terminal uses the first nonempty command line without splitting Unicode", () => {
  assert.equal(commandLine("  \r\n   printf hello  \nprivate second line"), "printf hello");
  assert.equal(commandLine(`${"x".repeat(158)}🙂tail`), `${"x".repeat(158)}…`);
});

test("live messages drop their images", () => {
  const options = { maxBytes: 8192, maxLines: 40 };
  const content = [{ type: "text", text: "Look" }, { type: "image", data: "AA==", mimeType: "image/png" }];
  for (const message of [{ role: "user", content }, { role: "custom", customType: "kernel-event", content, details: {} }]) {
    assert.deepEqual(projectToolDetails({ sdkType: "message_end", message }, options).message.content, [content[0]]);
  }
});
