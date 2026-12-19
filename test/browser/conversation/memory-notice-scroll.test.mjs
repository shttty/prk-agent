import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";
import { text } from "../../fixtures/gateway/assemble-gateway.mjs";

const rule = Array.from({ length: 40 }, (_, index) => `Long rule line ${index + 1} with enough words to wrap`).join("\n");
const add = 'gateway.memory(operations=[{"action": "add", "target": "control", "scope":"global", "existing":"none", "value":"durable", "home":"control", "content": "Short rule"}])';
const replace = `gateway.memory(operations=[{"action": "replace", "target": "control", "scope":"global", "existing":"same_fact_update", "value":"durable", "home":"control", "old_text": "Short rule", "content": ${JSON.stringify(rule)}}])`;

// A finger on an open memory notice must move the conversation: the change preview is part of the page, not a
// second scroll container that keeps the gesture.
test("on a phone, swiping over an open memory notice scrolls the conversation", async (t) => {
  const f = await browserFixture(t, { phone: true, answer({ messages }) {
    const last = messages.at(-1);
    if (last.role === "toolResult" || text(last).startsWith("Memory updated:")) return fauxAssistantMessage("Rule saved.");
    const code = { "Add rule": add, "Rewrite rule": replace }[text(last)];
    if (code) return fauxAssistantMessage(fauxToolCall("kernel_code", { code }), { stopReason: "toolUse" });
    return fauxAssistantMessage("Filler reply ".repeat(80));
  } });
  const id = await f.create();
  for (const prompt of ["Add rule", "Rewrite rule", "Filler one", "Filler two", "Filler three"]) await f.complete(id, await f.send(id, prompt));
  await f.open(id);
  // The virtualizer opens pinned to the bottom; scroll up to mount the earlier memory notices.
  await f.page.locator("#transcript").evaluate((node) => {
    node.dispatchEvent(new WheelEvent("wheel", { deltaY: -1, bubbles: true }));
    node.scrollTop = 0;
  });
  const notice = f.page.locator('#transcript [data-memory-notice="control"]').last();
  await notice.locator('[data-action="toggle-note"]').click();
  const preview = notice.locator(".pi-memory-changes");
  await preview.waitFor();
  await f.page.waitForTimeout(400);
  const transcript = f.page.locator("#transcript");
  await notice.evaluate((node) => {
    const viewport = document.querySelector("#transcript");
    viewport.scrollTop += node.getBoundingClientRect().top - viewport.getBoundingClientRect().top - 40;
  });
  await f.page.waitForTimeout(200);
  const evidence = process.env.PI_TEST_WEB_EVIDENCE;
  if (evidence) await f.page.screenshot({ path: `${evidence}/memory-notice-open.png`, animations: "disabled" });
  const before = await transcript.evaluate((node) => node.scrollTop);
  // Raw touch points go through the compositor's gesture scrolling, which picks and latches the scroller like a finger.
  const cdp = await f.page.context().newCDPSession(f.page);
  const touch = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x: 100, y }] });
  const start = await preview.evaluate((node) => Math.round(node.getBoundingClientRect().top + 240));
  await touch("touchStart", start);
  for (let step = 1; step <= 20; step++) await touch("touchMove", start - step * 10);
  await touch("touchEnd");
  await f.page.waitForTimeout(400);
  if (evidence) await f.page.screenshot({ path: `${evidence}/memory-notice-swiped.png`, animations: "disabled" });
  assert.equal(await preview.evaluate((node) => node.scrollTop), 0, "the preview shows its whole content and never scrolls itself");
  assert(await transcript.evaluate((node) => node.scrollTop) - before > 150, "the conversation moves under the finger");
  // A one-sided change (an add has only the new text) spans the whole row instead of half of it.
  const added = f.page.locator('#transcript [data-memory-notice="control"]').first();
  await added.locator('[data-action="toggle-note"]').click();
  const diff = added.locator('[data-memory-change="add"] .pi-memory-diff');
  await diff.waitFor();
  if (evidence) await f.page.screenshot({ path: `${evidence}/memory-notice-add.png`, animations: "disabled" });
  const [row, side] = await diff.evaluate((node) => [node.closest(".message-row").clientWidth, node.querySelector('[data-side="after"]').offsetWidth]);
  assert.equal(side, row, "the only side fills the message row");
});
