import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fauxAssistantMessage, fauxText, fauxThinking, getCurrentTools } from "@earendil-works/pi-ai";
import { gatewayFixture, text, tool } from "../../fixtures/gateway/assemble-gateway.mjs";
import { installShakeFixture, pixel } from "./install-shake-fixture.mjs";
import { webEvents } from "./shake-web-events.mjs";

const code = "```js\n" + "OLD_CODE_MARKER ".repeat(440) + "\n```";
const xml = '<trace mode="present">\n' + "OLD_XML_MARKER ".repeat(310) + "\n</trace>";
const recent = "~~~\n" + "RECENT_CODE_MARKER ".repeat(410) + "\n~~~";
const reasoning = "HISTORIC_THINKING_MARKER ".repeat(110);

test("/shake changes the next model request, keeps raw history, marks the cut and refreshes usage", async (t) => {
  const f = await gatewayFixture(t, { web: true, config: { session: { workerTools: "direct", noExtensions: false, shakeKeepTokens: 10_000 } } });
  await installShakeFixture(f.root);
  await f.stageArtifacts();
  const id = await f.create();
  const catalog = await f.request("nativeCapabilities", { sessionId: id });
  assert.equal(catalog.commands.find(({ name }) => name === "shake")?.source, "extension");
  assert.equal((await f.request("nativeAction", { sessionId: id, requestId: crypto.randomUUID(), action: "shake" })).status, "unavailable");
  const turn = async (message) => assert.equal((await f.complete(id, await f.send(id, message))).status, "completed");
  const feedback = () => f.state(id).extensionUi.notifications.at(-1);
  const command = async (message, send = (text) => f.send(id, text)) => {
    const previous = feedback()?.id;
    const receipt = await send(message);
    assert.equal((await f.complete(id, receipt)).status, "completed");
    const notice = feedback();
    assert.notEqual(notice?.id, previous, "each extension command reports a fresh one-line notice");
    assert(!notice.message.includes("\n"));
    return { ...notice, operationId: receipt.operationId };
  };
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
  const toolEntryId = (name) => initial.messageEntryIds[initial.messages.findIndex((message) => message.toolName === name)];
  const firstId = toolEntryId("old_first");
  const imageId = toolEntryId("old_image");
  const imageCallId = initial.messages.find(({ toolName }) => toolName === "old_image").toolCallId;
  const originalImage = await f.request("toolContent", { sessionId: id, toolCallId: imageCallId });
  assert(originalImage.result.content.some((block) => block.type === "image"));
  assert(initial.messages.some(({ role, content }) => role === "assistant" && content.some((block) => block.type === "thinking" && block.thinking === reasoning)));
  const callCount = f.provider.state.callCount;
  for (const input of ["/shake undo", "/shake keep=-1"]) {
    const notice = await command(input);
    assert.equal(notice.type, "error");
    assert.match(notice.message, /用法：\/shake/u);
  }
  assert.equal((await command("/shake keep=60000")).message, "没有可剪的");
  assert.equal((await f.request("state", { sessionId: id })).historyThrough, initial.historyThrough);
  const events = webEvents(t, `${f.url}/api/sessions/${id}/events`);
  assert.equal((await events.next()).value.historyThrough, initial.historyThrough);
  const shaken = await command("/shake keep=500 block=1400", webSend);
  assert.equal(shaken.type, "info");
  const saved = /^盖了 3 条，约省 ([\d,]+) token$/u.exec(shaken.message); // Two tool results and the code block, not the smaller XML block.
  assert(saved);
  const tokensSaved = Number(saved[1].replaceAll(",", ""));
  assert(tokensSaved > 5_000);
  assert.equal(f.provider.state.callCount, callCount);
  let updated, completed;
  for await (const event of events) {
    assert.notEqual(event.details?.sdkType, "agent_start");
    if (event.type === "operation_completed") completed = event;
    if (event.type !== "snapshot" || event.details.snapshot.historyThrough === initial.historyThrough) continue;
    updated = event.details.snapshot;
    break;
  }
  assert.equal(completed?.operationId, shaken.operationId);
  assert.equal(updated.messages, undefined, "push is a lightweight web snapshot");
  assert.equal(updated.extensionUi.notifications.at(-1).message, shaken.message);
  assert.equal(updated.state, "idle");
  assert.equal(updated.operation, undefined);
  assert(updated.contextUsage.percent < initial.contextUsage.percent);
  assert(updated.contextUsage.tokens < initial.contextUsage.tokens);
  const pageResponse = await fetch(`${f.url}/api/sessions/${id}/history-page?through=${updated.historyThrough}`);
  assert(pageResponse.ok);
  const after = await pageResponse.json();
  assert.deepEqual(after.messages, initial.messages);
  assert.deepEqual(after.messageEntryIds, initial.messageEntryIds);
  assert.deepEqual(after.compactions, [{ entryId: updated.historyThrough, beforeEntryId: null, kind: "shake",
    summary: `以上 3 条大内容已收起，模型只看到占位 · 约省 ${tokensSaved.toLocaleString("en-US")} token` }]);

  assert.match((await command("  /shake\timages keep=500")).message, /^盖了 1 条/u);
  assert.match((await command("/shake thinking keep=500")).message, /^盖了 1 条/u);
  assert.equal((await command("/shake")).message, "没有可剪的"); // One-shot keep did not change the configured default.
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
    assert(text(user).includes(`; read with entry_read(entry_id="${userEntryId}")]`));
    assert(text(user).includes(xml));
    assert(!text(user).includes("OLD_CODE_MARKER"));
    assert(messages.some((message) => message.role === "user" && text(message) === recent));
    for (const name of ["old_first", "old_second"]) {
      const result = messages.find((message) => message.role === "toolResult" && message.toolName === name);
      assert(text(result).startsWith(`[${name} output omitted (~`));
      assert(text(result).endsWith(`; read with entry_read(entry_id="${toolEntryId(name)}")]`));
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
    assert.equal(rejected.accepted, false, JSON.stringify(rejected));
    assert.match(rejected.error, /queue must be/u);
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
  const marks = raw.filter(({ customType }) => customType === "gateway-shake");
  assert.deepEqual(marks[0].data, { count: 3, tokensSaved });
  assert(marks.every(({ data }) => Object.keys(data).sort().join(",") === "count,tokensSaved"));

  const missing = "does-not-exist";
  const reopened = [];
  f.provider.setResponses([
    ({ messages }) => {
      assert(getCurrentTools(messages).some(({ name }) => name === "entry_read"), "direct request declares entry_read");
      return tool("entry_read", { entry_id: firstId });
    },
    ({ messages }) => {
      const hint = messages.at(-1).content.at(-1).text;
      assert.match(hint, /offset=16000\)\]$/u);
      return tool("entry_read", { entry_id: firstId, offset: Number(/offset=(\d+)/u.exec(hint)[1]) });
    },
    tool("entry_read", { entry_id: imageId }), tool("entry_read", { entry_id: missing }),
    ({ messages }) => {
      reopened.push(...messages.filter(({ toolName }) => toolName === "entry_read"));
      return fauxAssistantMessage("Read back.");
    },
  ]);
  await turn("Read the original entries named by the shake placeholders.");
  assert.equal(reopened.length, 4);
  const [first, second, imageResult, notFound] = reopened;
  assert.equal([...first.content[0].text].length, 16_000);
  assert.equal(first.content[0].text + text(second), text(raw.find(({ id }) => id === firstId).message));
  assert.deepEqual(imageResult.content, raw.find(({ id }) => id === imageId).message.content);
  assert.equal(notFound.isError, true);
  assert.match(text(notFound), /No entry "does-not-exist" in this session\./u);

  const action = (action, args) => f.request("nativeAction", { sessionId: id, requestId: crypto.randomUUID(), action, args });
  assert.equal((await action("tool-mode", { mode: "code" })).status, "completed");
  let displayed;
  f.provider.setResponses([tool("kernel_code", { code: `p = gateway.entry_read(entry_id="${firstId}")
assert len(p['text']) == p['nextOffset'] == 16000
assert gateway.entry_read(entry_id="${firstId}", offset=p['nextOffset'])['text'].endswith('🚧 ')
image = gateway.entry_read(entry_id="${imageId}")['images'][0]
display({image['mimeType']: image['data']}, raw=True)` }), ({ messages }) => {
    displayed = messages.at(-1);
    return fauxAssistantMessage("Displayed.");
  }]);
  await turn("Read the original via Gateway and display its image.");
  assert.equal(displayed.isError, false, text(displayed));
  assert.deepEqual(displayed.content.find(({ type }) => type === "image"), originalImage.result.content.find(({ type }) => type === "image"));

  assert.equal((await action("tool-mode", { mode: "direct" })).status, "completed");
  const beforeFirst = initial.messageEntryIds[initial.messages.findIndex((message) => text(message).startsWith("Before blocks."))];
  assert.equal((await action("tree", { entryId: beforeFirst })).status, "completed");
  let outsideBranch;
  f.provider.setResponses([tool("entry_read", { entry_id: firstId }), ({ messages }) => {
    outsideBranch = messages.at(-1);
    return fauxAssistantMessage("Rejected.");
  }]);
  await turn("Try an ID from the branch just left.");
  assert.equal(outsideBranch.isError, true);
  assert.match(text(outsideBranch), /not on the current branch/u);
});
