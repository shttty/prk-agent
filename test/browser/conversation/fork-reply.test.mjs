import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";
import { text } from "../../fixtures/gateway/assemble-gateway.mjs";

const replyTo = (f, prompt) => f.page.locator("#messages .pi-message-assistant[data-message-id]").filter({ hasText: `Reply to ${prompt}` });

test("fork button opens a new conversation after a turn ends without a reload and while the source is running", async (t) => {
  const release = Promise.withResolvers();
  const f = await browserFixture(t, { config: { terminal: { yieldMs: 0 } }, async answer(context) {
    const last = context.messages.at(-1);
    const prompt = text(last);
    if (prompt === "Hold source") await release.promise;
    if (prompt === "Wake later") return fauxAssistantMessage(fauxToolCall("kernel_code", { code: "import asyncio\nawait asyncio.sleep(1)" }), { stopReason: "toolUse" });
    if (last.role === "toolResult") return fauxAssistantMessage("Cell started.");
    return fauxAssistantMessage(`Reply to ${prompt.startsWith("Cell ") ? "finished cell" : prompt}`);
  } });
  const id = await f.create();
  await f.open(id);
  await f.complete(id, await f.send(id, "Saved prompt"));
  await f.complete(id, await f.send(id, "Wake later"));
  // Both the requested turn and the turn the finished cell wakes become forkable on the open page, without a reload.
  for (const prompt of ["Saved prompt", "finished cell"]) {
    await replyTo(f, prompt).hover();
    await replyTo(f, prompt).locator('[data-action="fork-message"]:not(:disabled)').waitFor();
  }
  try {
    const running = await f.send(id, "Hold source");
    await f.open(id);
    await f.page.locator("#composer-form[data-busy]").waitFor();
    const message = replyTo(f, "Saved prompt");
    await message.hover();
    const button = message.locator('[data-action="fork-message"]');
    assert.equal(await button.isEnabled(), true);
    const response = f.page.waitForResponse((res) => res.request().method() === "POST" && new URL(res.url()).pathname.endsWith("/native") && res.request().postDataJSON()?.action === "fork-reply");
    await button.click();
    const result = await (await response).json();
    assert.equal(result.status, "completed", JSON.stringify(result));
    await f.page.waitForURL((url) => url.hash.includes(result.data.session.sessionId));
    await message.waitFor();
    assert.equal(f.state(id).operation.operationId, running.operationId);
    release.resolve();
    assert.equal((await f.complete(id, running)).status, "completed");
  } finally { release.resolve(); }
});
