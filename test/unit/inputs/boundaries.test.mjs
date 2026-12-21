import assert from "node:assert/strict";
import test from "node:test";
import { parseInstanceConfig } from "../../../src/config/execution-target/parse-instance-config.ts";
import { validateRequest } from "../../../src/gateway/wire/validate-request.ts";
import { composerMode } from "../../../web/chat/composer/composer-mode.js";
import { commandLine } from "../../../src/workspace/model-terminals/commands/command-line.ts";
import { projectToolDetails } from "../../../src/gateway/tool-content/format-details.ts";
import { DEFAULT_LIMITS_OPTIONS } from "../../../src/config/limits/limits-options.ts";
import { parseShellCwd } from "../../../src/workspace/model-terminals/output/parse-shell-cwd.ts";
import { parsePrkConfig } from "../../../src/config/document/parse-prk-config.ts";

test("instances route by id and reject removed configuration and deployment fields", () => {
  const fields = { local: true, label: "Workbench", cwd: "/work" };
  assert.equal(parseInstanceConfig([{ ...fields, id: "fixture" }])[0].kernel.target, "fixture");
  for (const target of [{ ...fields, name: "fixture" }, { ...fields, id: "fixture", name: "fixture" }]) {
    assert.throws(() => parseInstanceConfig([target]), /replace the removed name field with id/);
  }
  assert.throws(() => parseInstanceConfig([{ ...fields, id: "fixture", bunPackages: { registry: "https://registry.example/" } }]));
  assert.throws(() => validateRequest({ v: 1, id: 1, method: "deployTargetEnvironment",
    params: { target: "fixture", bunPackages: { example: "1.0.0" } } }), { code: "INVALID_REQUEST" });
});

test("only uploaded attachments count as drafts; wire accepts empty text but not an attachments field", () => {
  const uploaded = { id: "a", name: "pixel.png", type: "image/png", size: 1, loaded: 1, path: "/u/files/x/pixel.png" };
  const input = { normalizedComposerText: "", candidateOptions: [], composerText: "", queue: "followUp" };
  assert.equal(composerMode({ ...input, attachments: [] }).hasDraft, false);
  assert.equal(composerMode({ ...input, attachments: [uploaded] }).hasDraft, true);
  assert.equal(composerMode({ ...input, composerText: "look", attachments: [uploaded, { ...uploaded, id: "b", loaded: 0, path: undefined }] }).hasDraft, false);
  const send = { v: 1, id: 1, method: "send", params: { sessionId: "s", requestId: "r", message: "" } };
  assert.deepEqual(validateRequest(send), send);
  assert.throws(() => validateRequest({ ...send, params: { ...send.params, message: "x", attachments: [] } }), { code: "INVALID_REQUEST" });
  const valid = { ...send, params: { ...send.params, message: '[prk-attachment path="/u/files/x/pixel.png"]' } };
  assert.deepEqual(validateRequest(valid), valid);
});

test("kernel execution settings accept exactly the yield switch and one supported cell mode", () => {
  const request = { v: 1, id: 1, method: "kernelExecutionSet" };
  for (const defaultCellMode of ["thread", "async", "isolated"]) {
    const valid = { ...request, params: { asyncExecution: false, defaultCellMode } };
    assert.deepEqual(validateRequest(valid), valid);
  }
  for (const params of [{ asyncExecution: true }, { defaultCellMode: "thread" }, { asyncExecution: "true", defaultCellMode: "thread" },
    { asyncExecution: true, defaultCellMode: "process" }, { asyncExecution: true, defaultCellMode: null },
    { asyncExecution: true, defaultCellMode: "thread", extra: true }]) {
    assert.throws(() => validateRequest({ ...request, params }), { code: "INVALID_REQUEST" });
  }
});

test("terminalOpen accepts only a bounded absolute shell path", () => {
  const request = { v: 1, id: 1, method: "terminalOpen", params: { sessionId: "s", name: "shell" } };
  const withShell = (shell) => ({ ...request, params: { ...request.params, shell } });
  assert.deepEqual(validateRequest(request), request);
  const valid = withShell("/opt/my shells/zsh");
  assert.deepEqual(validateRequest(valid), valid);
  const fallback = { ...request, params: { ...request.params, fallbackShell: "/bin/zsh" } };
  assert.deepEqual(validateRequest(fallback), fallback);
  assert.throws(() => validateRequest({ ...fallback, params: { ...fallback.params, fallbackShell: "zsh" } }), { code: "INVALID_REQUEST" });
  for (const invalid of ["", "bash", "~/bin/bash", "/bin/ba\0sh", "/bin/ba\nsh", "/bin/ba\rsh", "/" + "x".repeat(DEFAULT_LIMITS_OPTIONS.cwdChars), null, 123]) {
    assert.throws(() => validateRequest(withShell(invalid)), { code: "INVALID_REQUEST" });
  }
  assert.throws(() => validateRequest({ ...valid, method: "subscribeTerminal" }), { code: "INVALID_REQUEST" });
});

test("model terminal decodes file OSC cwd but preserves raw Kitty paths", () => {
  assert.equal(parseShellCwd("file://target/%E7%BB%88%E7%AB%AF%20space"), "/终端 space");
  assert.equal(parseShellCwd("kitty-shell-cwd://target/终端 space%20"), "/终端 space%20");
  assert.equal(parseShellCwd("file://localhost/raw%path"), "/raw%path");
  assert.equal(parseShellCwd("file://target"), undefined);
  assert.equal(parseShellCwd("http://target/wrong"), undefined);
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

test("http options default to UI + persistent token auth on port 8787 and reject invalid auth combinations", () => {
  const defaults = parsePrkConfig({});
  assert.equal(defaults.http.port, 8787);
  assert.equal(defaults.http.ui, true);
  assert.equal(defaults.http.strictPort, false);
  assert.deepEqual(defaults.http.auth, { enabled: true, rotateOnStart: false });
  assert.equal(parsePrkConfig({ http: { ui: false, strictPort: true, auth: { enabled: false } } }).http.auth.enabled, false);
  assert.equal(parsePrkConfig({ http: { auth: { rotateOnStart: true } } }).http.auth.rotateOnStart, true);
  assert.equal(parsePrkConfig({ http: { auth: { token: "my-fixed-secret" } } }).http.auth.token, "my-fixed-secret");
  for (const bad of [
    { auth: { unknown: true } },
    { auth: { enabled: "yes" } },
    { auth: { rotateOnStart: 1 } },
    { auth: { token: "" } },
    { auth: { token: " padded " } },
    { auth: { token: "bad\ntoken" } },
    { auth: { rotateOnStart: true, token: "fixed" } },
    { ui: "no" },
    { strictPort: 1 },
  ]) {
    assert.throws(() => parsePrkConfig({ http: bad }), /Invalid PRK configuration/);
  }
});

test("historyPage throughEntryId and turnOutline enforce wire parameter boundaries", () => {
  for (const params of [
    { sessionId: "s1", before: "e2" },
    { sessionId: "s1", through: "e2" },
    { sessionId: "s1", through: null },
    { sessionId: "s1", throughEntryId: "e1" },
    { sessionId: "s1", before: "e2", throughEntryId: "e1" },
    { sessionId: "s1", through: "e2", throughEntryId: "e1" },
  ]) {
    const req = { v: 1, id: 1, method: "historyPage", params };
    assert.deepEqual(validateRequest(req), req);
  }
  for (const params of [
    { sessionId: "s1" },
    { sessionId: "s1", before: "e2", through: "e1" },
    { sessionId: "s1", through: null, throughEntryId: "e1" },
    { sessionId: "s1", throughEntryId: "" },
    { sessionId: "s1", throughEntryId: null },
    { sessionId: "s1", before: "e2", extra: "x" },
  ]) {
    assert.throws(() => validateRequest({ v: 1, id: 1, method: "historyPage", params }), { code: "INVALID_REQUEST" });
  }
  assert.deepEqual(validateRequest({ v: 1, id: 1, method: "turnOutline", params: { sessionId: "s1" } }).method, "turnOutline");
  assert.throws(() => validateRequest({ v: 1, id: 1, method: "turnOutline", params: { sessionId: "s1", extra: 1 } }), { code: "INVALID_REQUEST" });
});
