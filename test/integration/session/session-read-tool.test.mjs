import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";
import { pixel } from "./install-shake-fixture.mjs";

const longOutput = `${"🟢".repeat(16_002)}final result`;

test("main can inspect a live tool and page its pre-compaction history without waking its session", async (t) => {
  const f = await gatewayFixture(t, { config: { session: { workerTools: "direct", noExtensions: false, idleTimeoutMs: 1_500 } } });
  const extensions = join(f.root, "agent", "extensions");
  await mkdir(extensions);
  await writeFile(join(extensions, "inspect-fixture.js"), `export default (pi) => pi.registerTool({
    name: "inspect_fixture", label: "Inspection fixture", description: "Produces a live update and images.",
    parameters: { type: "object", properties: { payload: { type: "string" } }, required: ["payload"] },
    async execute(_id, _args, signal, update, ctx) {
      update?.({ content: [{ type: "text", text: "partial output" }], details: {} });
      await ctx.ui.select("Finish the fixture", ["Finish"], { signal });
      return { content: [{ type: "text", text: ${JSON.stringify(longOutput)} },
        ...Array.from({ length: 10 }, () => ({ type: "image", mimeType: "image/png", data: ${JSON.stringify(pixel)} }))], details: {} };
    }
  });`);
  await f.stageArtifacts();
  const { session: main } = await f.request("createSession", { main: true, label: "Inspector" });
  const target = await f.create("Tool worker");
  const peer = await f.create("Unrelated peer");
  const targetState = () => f.request("state", { sessionId: target });
  const sendTool = (id, name, args) => f.send(id, `TOOL ${JSON.stringify({ name, args })}`);
  const call = async (id, name, args) => {
    const completion = await f.complete(id, await sendTool(id, name, args));
    assert.equal(completion.status, "completed", JSON.stringify(completion));
    const message = f.state(id).messages.findLast((m) => m.role === "toolResult" && m.toolName === name);
    assert(message, `Missing ${name} result`);
    return (await f.request("toolContent", { sessionId: id, toolCallId: message.toolCallId })).result;
  };
  const list = async (options = {}) => {
    const message = await call(main.sessionId, "session_list", { sessionId: target, ...options });
    assert.equal(message.isError, false, text(message));
    return JSON.parse(text(message));
  };
  const args = { payload: "hello".repeat(140) };
  const receipt = await sendTool(target, "inspect_fixture", args);
  const prompt = await until(async () => (await targetState()).extensionUi?.prompts.find((p) => p.title === "Finish the fixture"), "tool's live select prompt");
  const current = await list();
  assert.equal(current.state, "running");
  assert.deepEqual(current.attention, { asking: false, blocked: true, stopped: false, retryPending: false, background: false });
  assert.equal(typeof current.kernel.state, "string");
  const running = current.recent.find((item) => item.toolName === "inspect_fixture");
  assert.equal(running.status, "running");
  assert.equal(running.truncated, true);
  assert.equal(typeof running.entryId, "string");
  const toolCallId = running.toolCallId;
  assert.equal(typeof toolCallId, "string");
  const request = { sessionId: target, toolCallId };
  const read = (options) => call(main.sessionId, "session_read_tool", { ...request, ...options });
  const live = await read();
  assert.equal(live.isError, false, text(live));
  assert.match(text(live), /^\[inspect_fixture: running\]\n=== arguments ===\n/);
  assert.match(text(live), /=== result ===\npartial output$/);
  const deny = await call(peer, "session_read_tool", request);
  assert.equal(deny.isError, true);
  assert.match(text(deny), /control authority/);

  const answer = await f.request("nativeAction", { sessionId: target, requestId: crypto.randomUUID(), action: "extension-ui", args: {
    operation: "dialog", id: prompt.id, value: "Finish",
  } });
  assert.equal(answer.status, "completed", JSON.stringify(answer));
  assert.equal((await f.complete(target, receipt)).status, "completed");
  await f.complete(target, await f.send(target, `Keep only newer history. ${"more recent words ".repeat(100)}`));
  assert.equal((await f.complete(target, await f.send(target, "/compact"))).status, "completed");
  const sleeping = await until(async () => {
    const snapshot = await targetState();
    return snapshot.state === "sleeping" && snapshot;
  }, "target sleeping after compaction");
  const latest = await list({ limit: 2 });
  assert.equal(latest.state, "sleeping");
  assert(latest.nextBeforeEntryId);
  assert(!latest.recent.some((item) => item.toolCallId === toolCallId));
  const old = await list({ beforeEntryId: latest.nextBeforeEntryId, limit: 50 });
  const found = old.recent.filter((item) => item.toolCallId === toolCallId);
  assert.deepEqual(found.map((item) => item.role), ["assistant", "toolResult"]);
  assert(found.every((item) => item.truncated && item.entryId && !item.status));
  assert(!latest.recent.some((item) => old.recent.some((earlier) => earlier.entryId === item.entryId)));
  const missing = await call(main.sessionId, "session_read_tool", { sessionId: target, toolCallId: "missing" });
  assert.equal(missing.isError, true);
  assert.match(text(missing), /not present/);
  const userArgs = await read({ part: "args" });
  assert.equal(text(userArgs), `[inspect_fixture: completed]\n${JSON.stringify(args, null, 2)}`);
  assert.equal(userArgs.content.some((part) => part.type === "image"), false);
  const initial = await read({ part: "result" });
  const tail = await read({ part: "result", offset: 16_000 });
  assert.equal(initial.content.filter((part) => part.type === "image").length, 8);
  assert.equal(tail.content.some((part) => part.type === "image"), false);
  assert.match(text(initial), /2 image\(s\) omitted/);
  assert.match(text(initial), /"offset":16000/);
  assert.equal(initial.content[1].text + tail.content[1].text, longOutput);
  const original = await f.request("toolContent", request);
  assert.deepEqual(original.args, args);
  assert.equal(original.result.content.filter((part) => part.type === "image").length, 10);
  assert.equal((await targetState()).state, "sleeping");
  assert.equal((await targetState()).streamId, sleeping.streamId);
});
