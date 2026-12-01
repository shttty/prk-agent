import assert from "node:assert/strict";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fauxAssistantMessage, fauxText, fauxThinking } from "@earendil-works/pi-ai";
import { gatewayFixture, text, tool } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

const pixel = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const code = "```js\n" + "OLD_CODE_MARKER ".repeat(440) + "\n```";
const xml = '<trace mode="present">\n' + "OLD_XML_MARKER ".repeat(310) + "\n</trace>";
const recent = "~~~\n" + "RECENT_CODE_MARKER ".repeat(410) + "\n~~~";
const reasoning = "HISTORIC_THINKING_MARKER ".repeat(110);

test("/shake changes the next model request, keeps raw history, marks the cut and refreshes usage", async (t) => {
  const f = await gatewayFixture(t, { web: true, config: { session: { workerTools: "direct", noExtensions: false, shakeKeepTokens: 10_000 } } });
  const extensions = join(f.root, "agent", "extensions");
  await mkdir(extensions);
  await writeFile(join(extensions, "shake-fixture.js"), `export default (pi) => {
    for (const [name, content] of Object.entries({
      old_first: [{ type: "text", text: "FIRST_TOOL_MARKER ".repeat(600) }],
      old_second: [{ type: "text", text: "SECOND_TOOL_MARKER ".repeat(600) }],
      skill_protected: [{ type: "text", text: "SKILL_TOOL_MARKER ".repeat(280) }],
      old_image: [{ type: "text", text: "image caption" }, { type: "image", data: ${JSON.stringify(pixel)}, mimeType: "image/png" }],
    })) pi.registerTool({ name, label: name, description: name, parameters: { type: "object", properties: {} },
      async execute() { return { content, details: {} }; } });
  };`);
  await f.stageArtifacts();
  const id = await f.create();
  const catalog = await f.request("nativeCapabilities", { sessionId: id });
  assert.equal(catalog.commands.find(({ name }) => name === "shake")?.source, "builtin");
  const frames = [];
  f.client.onEvent((event) => frames.push(event));
  await f.request("subscribe", { sessionId: id });
  const turn = async (message) => assert.equal((await f.complete(id, await f.send(id, message))).status, "completed");
  const native = (input) => f.request("nativeAction", { sessionId: id, requestId: crypto.randomUUID(), action: "shake", args: { input } });
  const webSend = async (message) => {
    const response = await fetch(`${f.url}/api/sessions/${id}/send`, { method: "POST", headers: { Origin: f.url, "Content-Type": "application/json" },
      body: JSON.stringify({ requestId: crypto.randomUUID(), message, mode: "auto" }) });
    assert(response.ok, `${response.status} ${await response.clone().text()}`);
    return response.json();
  };
  f.provider.setResponses([
    tool("old_first", {}), tool("old_second", {}), tool("skill_protected", {}), tool("old_image", {}),
    fauxAssistantMessage([fauxThinking(reasoning), fauxText("Keep this visible reply.")]),
    fauxAssistantMessage("Recent reply."),
  ]);
  await turn(`Before blocks.\n${code}\nBetween blocks.\n${xml}\nAfter blocks.`);
  await turn(recent);
  const initial = await f.request("subscribe", { sessionId: id });
  assert.equal(initial.messages.filter(({ role }) => role === "toolResult").length, 4);
  const imageCallId = initial.messages.find(({ toolName }) => toolName === "old_image").toolCallId;
  const originalImage = await f.request("toolContent", { sessionId: id, toolCallId: imageCallId });
  assert(originalImage.result.content.some((block) => block.type === "image"));
  assert(initial.messages.some(({ role, content }) => role === "assistant" && content.some((block) => block.type === "thinking" && block.thinking === reasoning)));
  const callCount = f.provider.state.callCount;
  assert.equal((await f.send(id, "/shake undo")).status, "failed");
  assert.equal((await f.send(id, "/shake keep=-1")).status, "failed");
  assert.equal((await native("keep=60000")).message, "没有可剪的");
  frames.length = 0;
  const shaken = await webSend("/shake keep=500 block=1400");
  assert.equal(shaken.status, "completed", JSON.stringify(shaken));
  assert.equal(shaken.data.count, 3); // Two tool results and the code block, not the smaller XML block.
  assert(shaken.data.tokensSaved > 5_000);
  assert.equal(f.provider.state.callCount, callCount);
  const updated = (await until(() => frames.find((event) => event.type === "snapshot" && event.details.snapshot.historyThrough !== initial.historyThrough), "shake observation")).details.snapshot;
  assert.equal(updated.state, "idle");
  assert.equal(updated.operation, undefined);
  assert(updated.contextUsage.percent < initial.contextUsage.percent);
  assert(updated.contextUsage.tokens < initial.contextUsage.tokens);
  assert(!frames.some(({ type }) => type === "request_accepted" || type === "state_changed"));
  const after = await f.request("historyPage", { sessionId: id, through: updated.historyThrough });
  assert.deepEqual(after.messages, initial.messages);
  assert.deepEqual(after.messageEntryIds, initial.messageEntryIds);
  assert.deepEqual(after.compactions, [{ entryId: updated.historyThrough, beforeEntryId: null, kind: "shake",
    summary: `以上 3 条大内容已收起，模型只看到占位 · 约省 ${shaken.data.tokensSaved.toLocaleString("en-US")} token` }]);

  assert.equal((await native("images keep=500")).data.count, 1);
  assert.equal((await native("thinking keep=500")).data.count, 1);
  assert.equal((await f.send(id, "/shake")).message, "没有可剪的"); // One-shot keep did not change the configured default.
  const pending = Promise.withResolvers();
  const release = Promise.withResolvers();
  f.provider.setResponses([async (context) => {
    pending.resolve(context.messages);
    await release.promise;
    return fauxAssistantMessage("After shake.");
  }]);
  try {
    const running = await f.send(id, "Verify the next request");
    const messages = await pending.promise;
    const user = messages.find((message) => message.role === "user" && text(message).startsWith("Before blocks."));
    const userEntryId = initial.messageEntryIds[initial.messages.findIndex((message) => text(message).startsWith("Before blocks."))];
    assert(text(user).startsWith("Before blocks.\n[code block omitted (~"));
    assert(text(user).includes(` · entry ${userEntryId}]`));
    assert(text(user).includes(xml));
    assert(!text(user).includes("OLD_CODE_MARKER"));
    assert(messages.some((message) => message.role === "user" && text(message) === recent));
    for (const name of ["old_first", "old_second"]) {
      const result = messages.find((message) => message.role === "toolResult" && message.toolName === name);
      const entryId = initial.messageEntryIds[initial.messages.findIndex((message) => message.toolName === name)];
      assert(text(result).startsWith(`[${name} output omitted (~`));
      assert(text(result).endsWith(` · entry ${entryId}]`));
      assert(!text(result).includes("TOOL_MARKER"));
    }
    assert(messages.some((message) => message.toolName === "skill_protected" && text(message).includes("SKILL_TOOL_MARKER")));
    const image = messages.find(({ toolName }) => toolName === "old_image");
    assert(!image.content.some(({ type }) => type === "image"));
    assert.match(text(image), /image caption\n\[image omitted /);
    const thought = messages.find((message) => message.role === "assistant" && text(message).includes("Keep this visible reply."));
    assert(!thought.content.some(({ type }) => type === "thinking"));
    assert.match(text(thought), /\[reasoning omitted /);
    const rejected = await f.send(id, "/shake keep=0");
    assert.equal(rejected.status, "unavailable", JSON.stringify(rejected));
    release.resolve();
    assert.equal((await f.complete(id, running)).status, "completed");
  } finally { release.resolve(); }

  const next = await f.request("subscribe", { sessionId: id });
  const page = await f.request("historyPage", { sessionId: id, through: next.historyThrough });
  const verificationId = page.messageEntryIds[page.messages.findIndex((message) => text(message) === "Verify the next request")];
  assert.equal(page.compactions.length, 3);
  assert(page.compactions.every(({ kind, beforeEntryId }) => kind === "shake" && beforeEntryId === verificationId));
  const dir = join(f.root, "sessions");
  const file = (await readdir(dir, { recursive: true })).find((name) => name.endsWith(".jsonl"));
  const raw = (await readFile(join(dir, file), "utf8")).trim().split("\n").map(JSON.parse);
  assert.deepEqual(raw.filter(({ type }) => type === "context_edit").length, 5);
  assert(raw.some(({ message }) => text(message).includes("FIRST_TOOL_MARKER")));
  assert(raw.some(({ message }) => text(message).includes(code)));
  assert(raw.some(({ message }) => message?.content?.some?.(({ thinking }) => thinking === reasoning)));
  assert(raw.some(({ message }) => message?.content?.some?.(({ data }) => data === pixel)));
  assert(raw.filter(({ customType }) => customType === "gateway-shake").every(({ data }) => Object.keys(data).sort().join(",") === "count,tokensSaved"));
});
