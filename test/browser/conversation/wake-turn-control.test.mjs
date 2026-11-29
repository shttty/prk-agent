import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";
import { text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

// The yielded cell finishes after the tool call returns; its completion wakes a turn no request started.
const cell = `TOOL ${JSON.stringify({ name: "kernel_code", args: { title: "Wake later", code: "import time\ntime.sleep(1)" } })}`;

test("a turn a finished cell wakes stops from the page and takes a message sent while it runs", async (t) => {
  const release = Promise.withResolvers();
  let wakes = 0;
  const f = await browserFixture(t, { config: { terminal: { yieldMs: 0 } }, viewport: { width: 390, height: 844 }, async answer(context, options) {
    const last = context.messages.at(-1);
    if (last.role === "toolResult") return fauxAssistantMessage("Cell started.");
    const prompt = text(last);
    if (!prompt.startsWith("Cell ")) return fauxAssistantMessage(`Reply to ${prompt}`);
    const wake = ++wakes;
    // The first wake hangs until the page stops it, the second until the test releases it.
    await (wake === 1 ? new Promise((resolve) => options.signal.addEventListener("abort", resolve, { once: true })) : release.promise);
    return fauxAssistantMessage(`Wake ${wake} reply`);
  } });
  try {
    const id = await f.create("Wake then control");
    await f.open(id);
    await f.complete(id, await f.send(id, cell));
    await until(() => wakes === 1, "first wake reached the provider");
    await f.page.locator("#composer-form[data-busy]").waitFor();
    await f.page.locator("#cancel-operation").click();
    await f.page.locator("#operation-bar[hidden]").waitFor({ state: "attached" });
    await f.page.locator("#composer-form:not([data-busy])").waitFor();
    assert.equal(f.state(id).state, "idle");

    await f.complete(id, await f.send(id, cell));
    await until(() => wakes === 2, "second wake reached the provider");
    await f.page.locator("#composer-form[data-busy]").waitFor();
    await f.page.locator("#composer").fill("Interject");
    const response = f.page.waitForResponse((item) => item.url().endsWith(`/api/sessions/${id}/send`));
    await f.page.locator("#send-message").click();
    const receipt = await (await response).json();
    assert.equal(receipt.accepted, true, JSON.stringify(receipt));
    await until(() => f.state(id).queuedMessages.steering.includes("Interject"), "message queued as steer");
    release.resolve();
    await f.page.locator("#messages .pi-message-user[data-entry-id]").filter({ hasText: "Interject" }).waitFor();
    await f.page.locator("#messages").getByText("Reply to Interject").waitFor();
    await f.page.locator("#composer-form:not([data-busy])").waitFor();
  } finally { release.resolve(); }
});
