import assert from "node:assert/strict";
import test from "node:test";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";

const phone = { viewport: { width: 390, height: 844 }, device: { isMobile: true, hasTouch: true } };
const long = Array.from({ length: 40 }, (_, index) => `Long entry line ${index + 1}`).join("\n");

// A finger on the open entry editor must move the memory page: the editor grows to its content instead of becoming
// a second scroll container that keeps the gesture.
test("on a phone, swiping over the memory entry editor scrolls the memory page", async (t) => {
  const f = await browserFixture(t, phone);
  await f.request("memoryChange", { operations: [
    { action: "add", target: "user", content: long },
    ...Array.from({ length: 12 }, (_, index) => ({ action: "add", target: "user", content: `Filler entry ${index + 1}` })),
  ] });
  await f.open(await f.create());
  await f.page.locator("#open-sidebar").click();
  await f.page.locator("#open-settings").click();
  await f.page.locator("#open-memory").click();
  await f.page.locator("#memory-layer-user").click();
  const page = f.page.locator('#memory-sheet .settings-detail[data-memory-detail="user"]');
  await f.page.locator('#memory-sheet [data-memory-entry="0"] [data-action="memory-edit"]').click();
  const editor = f.page.locator("#memory-content");
  await editor.waitFor();
  const evidence = process.env.PI_TEST_WEB_EVIDENCE;
  if (evidence) await f.page.screenshot({ path: `${evidence}/memory-editor-open.png`, animations: "disabled" });
  // Raw touch points go through the compositor's gesture scrolling, which picks and latches the scroller like a finger.
  const cdp = await f.page.context().newCDPSession(f.page);
  const touch = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x: 200, y }] });
  const start = await editor.evaluate((node) => Math.round(node.getBoundingClientRect().top + 120));
  await touch("touchStart", start);
  for (let step = 1; step <= 20; step++) await touch("touchMove", start - step * 10);
  await touch("touchEnd");
  await f.page.waitForTimeout(400);
  if (evidence) await f.page.screenshot({ path: `${evidence}/memory-editor-swiped.png`, animations: "disabled" });
  const { inner, scrolled } = await editor.evaluate((node) => ({ inner: node.scrollHeight - node.clientHeight, scrolled: node.scrollTop }));
  assert.deepEqual({ inner, scrolled }, { inner: 0, scrolled: 0 }, "the editor shows its whole content and never scrolls itself");
  assert(await page.evaluate((node) => node.scrollTop) > 150, "the page moves under the finger");
});
