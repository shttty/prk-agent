import assert from "node:assert/strict";
import test from "node:test";
import { validateToolArguments } from "@earendil-works/pi-ai";
import { SessionManager } from "@earendil-works/pi-coding-agent";
import { openSession } from "../../../src/gateway/derivation/open-session.ts";
import { entrySend } from "../../../src/gateway/entries/send-to-entry.ts";
import { raiseMemoryLimit } from "../../../src/kernel/process/raise-memory-limit.ts";
import { registerMemoryTool } from "../../../src/plugins/kernel/register-memory-tool.ts";
import { DEFAULT_DERIVED_SCHEMAS } from "../../../src/plugins/sessions/default-schema.ts";
import { createOpenSessionTool } from "../../../src/plugins/sessions/tools/open-session.ts";
import { createEntrySendTool } from "../../../src/plugins/sessions/tools/send-to-entry.ts";
import { createSpawnTool } from "../../../src/plugins/sessions/tools/spawn.ts";
import { spawn } from "../../../src/sessions/derivation/lifecycle/create-child.ts";
import { validateOperations } from "../../../src/sessions/memory/batches/validate-operations.ts";
import { MEMORY_REQUEST_SCHEMA } from "../../../src/sessions/memory/memory-schema.ts";
import { createRead } from "../../../src/sessions/target-files/create-read.ts";
import { createWrite } from "../../../src/sessions/target-files/create-write.ts";

const blank = " \u00a0\t\n";
const parse = (tool, args) => validateToolArguments(tool, { name: tool.name, arguments: args });
const invoke = (tool, args, id = "tool-id") => tool.execute(id, parse(tool, args));

function userSession() {
  const manager = SessionManager.inMemory();
  return { manager, sessionId: manager.getSessionId(), label: "Sender" };
}

test("session_open rejects blank handoff labels and messages before creating a session", async () => {
  const source = userSession();
  const sessionOptions = { maxMessageChars: 16_384 };
  const ctx = { derivation: { derivationSchemas: DEFAULT_DERIVED_SCHEMAS }, methods: {
    storedSession: () => source, createManagedSession: () => assert.fail("Must not create a session"),
  }, host: { config: { session: sessionOptions } } };
  const tool = createOpenSessionTool({ schemas: DEFAULT_DERIVED_SCHEMAS, sessionOptions,
    open: (input) => openSession(ctx, source.sessionId, input) });
  const input = { project: null, label: "Handoff", message: "Work request" };
  await assert.rejects(invoke(tool, { ...input, label: blank }), /non-empty handoff session label/);
  await assert.rejects(invoke(tool, { ...input, message: blank }), /Invalid handoff message/);
});

test("session_spawn rejects the whole batch when any label is blank", async () => {
  const source = userSession();
  const ctx = { schemas: DEFAULT_DERIVED_SCHEMAS, env: { get: () => source,
    spawn: () => assert.fail("Must not spawn any child") }, closing: new Set(), busy: new Set() };
  const tool = createSpawnTool({ schemas: ctx.schemas, spawn: (input) => spawn(ctx, source.sessionId, input) });
  const tasks = [{ label: "Run checks", task: "Verify the change" }, { label: blank, task: "Review" }];
  await assert.rejects(invoke(tool, { context: "Shared context", tasks }), /non-empty label.*every child task/);
});

test("entry_send only delivers nonblank text to registered entry IDs", async () => {
  const source = userSession();
  const entry = "qq:bot-1";
  const delivered = [];
  const ctx = { derivation: { derivationSchemas: DEFAULT_DERIVED_SCHEMAS }, methods: { storedSession: () => source },
    entries: { records: new Map([[entry, { entryId: entry }]]), online: new Map([[entry, (message) => delivered.push(message)]]) } };
  const tool = createEntrySendTool({ entrySend: (entry, text) => entrySend(ctx, source.sessionId, entry, text) });
  await assert.rejects(invoke(tool, { entry, text: blank }), { code: "INVALID_REQUEST", message: /must not be blank/ });
  await assert.rejects(invoke(tool, { entry: `${entry}!`, text: "Not delivered" }), { code: "NOT_FOUND" });
  assert.deepEqual(delivered, []);
  assert.deepEqual((await invoke(tool, { entry, text: " Hello " })).structuredContent, { accepted: true });
  assert.deepEqual(delivered, [{ entryId: entry, sessionId: source.sessionId, label: source.label, text: " Hello " }]);
});

test("memory batch rejects blank entries and match strings but preserves literal nonblank matches", () => {
  const tool = { name: "memory", parameters: MEMORY_REQUEST_SCHEMA };
  const operation = { action: "replace", target: "user", content: " new ", old_text: " previous " };
  const validate = (operations) => validateOperations(parse(tool, { operations }));
  for (const field of ["content", "old_text"]) {
    assert.throws(() => validate([operation, { ...operation, [field]: blank }]),
      { code: "INVALID_REQUEST", message: new RegExp(`operations\\[1\\] replace ${field} must not be blank`) });
  }
  assert.deepEqual(validate([operation]), [{ ...operation, content: "new" }]);
});

test("kernel_memory rejects blank reasons before requesting approval", async () => {
  let tool;
  const ctx = { configuration: { target: "test" } };
  registerMemoryTool({ registerTool: (definition) => { tool = definition; } },
    (max, reason) => raiseMemoryLimit(ctx, max, reason, () => assert.fail("Must not request approval")));
  await assert.rejects(invoke(tool, { max: "1G", reason: blank }), /A reason is required/);
});

test("target file tool results require absolute paths and any returned hash must be lowercase hex", async () => {
  let reply;
  const ctx = { cwd: "/work", lease: () => ({ request: () => reply }) };
  const read = createRead(ctx), write = createWrite(ctx);
  const input = { path: "file", content: "" };
  reply = { content: [], details: { path: "relative/file" } };
  await assert.rejects(invoke(read, { path: input.path }), /Invalid target read result/);
  reply = { content: [], details: { path: "/work/file", hash: "A".repeat(64) } };
  await assert.rejects(invoke(write, input), /Invalid target write result/);
  delete reply.details.hash;
  await assert.rejects(invoke(write, input), /has no written-file hash/);
  assert.deepEqual(await invoke(read, { path: input.path }), reply);
  reply.details.hash = "a".repeat(64);
  assert.deepEqual(await invoke(write, input), reply);
});
