import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";
import { until } from "../../fixtures/until.mjs";

const input = "#composer";
const form = "#composer-form";
const expand = "#composer-expand";
const pending = "#messages .pi-message-user[data-pending]";

const phone = { width: 390, height: 844 };

test("phone composer: tight bottom, click-to-expand editor, optimistic send", async (t) => {
  const f = await browserFixture(t, { viewport: phone, answer: async () => fauxAssistantMessage("Controlled response") });
  const id = await f.create("Phone composer");
  const page = f.page;
  await f.open(id);
  await page.locator(`${input}[data-status="idle"]`).waitFor();
  const bottomGap = await page.evaluate((form) => innerHeight - document.querySelector(form).getBoundingClientRect().bottom, form);
  assert(bottomGap <= 30, `space under the phone composer: ${bottomGap}px`);
  const evidence = process.env.PI_TEST_WEB_EVIDENCE;
  if (evidence) {
    await page.emulateMedia({ colorScheme: "light" });
    await page.locator(form).screenshot({ path: `${evidence}/composer-full.png`, animations: "disabled" });
  }

  const sends = [];
  page.on("request", (request) => { if (request.method() === "POST" && new URL(request.url()).pathname === `/api/sessions/${id}/send`) sends.push(request.postDataJSON().message); });
  const box = async (selector) => page.locator(selector).boundingBox();
  const button = page.locator(expand);
  const collapsedHeight = (await box(form)).height;
  assert.equal(await button.getAttribute("aria-expanded"), "false");
  assert(await button.getAttribute("aria-label"));
  await page.locator(input).fill("Line one");
  await button.click();
  await page.locator(`${form}[data-expanded]`).waitFor();
  assert.equal(await button.getAttribute("aria-expanded"), "true");
  assert(await page.locator(input).evaluate((node) => node === document.activeElement), "expanding keeps the input focused");
  // The form, not the textarea: an ancestor that keeps its collapsed max-height would clip the field.
  assert((await box(form)).height > 844 * 0.6, `expanded editor height ${(await box(form)).height}`);
  await page.locator(input).press("End");
  await page.locator(input).press("Enter");
  await page.keyboard.type("Line two");
  assert.equal(await page.locator(input).innerText(), "Line one\nLine two");
  await button.click();
  await page.locator(`${form}:not([data-expanded])`).waitFor();
  assert.equal(await button.getAttribute("aria-expanded"), "false");
  assert(Math.abs((await box(form)).height - collapsedHeight) < 40, "collapsed editor returns to its size");
  // The same button toggles from the keyboard.
  await button.focus();
  await page.keyboard.press("Enter");
  await page.locator(`${form}[data-expanded]`).waitFor();
  assert.deepEqual(sends, [], "Enter in the expanded editor inserts a line break, it never sends");

  // Send from the expanded editor: it folds back, the message shows at once and is never doubled by the SDK record.
  await page.locator("#send-message").click();
  await page.locator(`${form}:not([data-expanded])`).waitFor();
  await page.locator(`#messages .pi-message-user`).filter({ hasText: "Line two" }).waitFor();
  await page.getByText("Controlled response").waitFor();
  assert.equal(await page.locator("#messages .pi-message-user").filter({ hasText: "Line two" }).count(), 1);
  assert.equal(await page.locator(pending).count(), 0);
  await page.locator(input).fill("Back to one line");
  await page.locator(input).press("Enter");
  await until(() => sends.length === 2, "collapsed Enter sends");

  // A refused send keeps a failed bubble and leaves the composer empty.
  const gate = Promise.withResolvers();
  await page.route(`**/api/sessions/${id}/send`, async (route) => {
    await gate.promise;
    await route.fulfill({ json: { accepted: false, requestId: route.request().postDataJSON().requestId, error: "Refused in test" } });
  }, { times: 1 });
  await page.locator(input).fill("Refused text");
  await page.locator("#send-message").click();
  await page.locator(pending).filter({ hasText: "Refused text" }).waitFor();
  assert.equal(await page.locator(input).textContent(), "");
  gate.resolve();
  const failed = page.locator("#messages .pi-message-user").filter({ hasText: "Refused text" });
  await failed.locator('[data-send-state="failed"]').waitFor();
  assert.equal(await page.locator(input).textContent(), "");
  assert.equal(await failed.count(), 1);
});

test("a sleeping session can change model without waking; focusing the composer wakes it and keeps focus", async (t) => {
  const f = await browserFixture(t, { viewport: phone, config: { session: { idleTimeoutMs: 1_500 } }, answer: async () => fauxAssistantMessage("Controlled response") });
  const sleeping = await f.create("Phone wake");
  const page = f.page;
  // Focusing a sleeping session's composer wakes it; the field keeps focus (a phone keeps its keyboard).
  await until(async () => (await f.request("state", { sessionId: sleeping })).state === "sleeping", "fixture session sleeping");
  await f.open(sleeping);
  await page.locator(`${input}[data-status="sleeping"]`).waitFor();
  await page.locator('#chat-model-select').click();
  await page.locator('[data-model-option="verification/faux-alt"]:not(:disabled)').click();
  await page.locator('#chat-model-select[data-setting-value="verification/faux-alt"]').waitFor();
  const afterModel = await f.request("state", { sessionId: sleeping });
  assert.equal(afterModel.model, "verification/faux-alt");
  assert.equal(afterModel.state, "sleeping");
  // The menu's catalog refresh runs without closing the menu or waking the session.
  await page.locator('#chat-model-select').click();
  const refreshed = page.waitForResponse((response) => response.url().endsWith("/api/models/refresh"));
  await page.locator('[data-action="refresh-model-catalog"]').click();
  assert.equal((await refreshed).status(), 200);
  await page.locator('[data-action="refresh-model-catalog"][data-state="idle"]').waitFor();
  await page.locator('[data-model-option="verification/faux-alt"]').waitFor();
  assert.equal(await page.locator("[data-refresh-notice]").count(), 0);
  await page.keyboard.press("Escape");
  assert.equal((await f.request("state", { sessionId: sleeping })).state, "sleeping");
  await page.evaluate((input) => {
    window.composerBlurs = 0;
    document.addEventListener("focusout", (event) => { if (event.target.id === input.slice(1)) window.composerBlurs += 1; }, true);
  }, input);
  await page.locator(input).click();
  await page.locator(`${input}:not([data-status="sleeping"])`).waitFor();
  await page.locator(`${input}[data-status="idle"]`).waitFor();
  assert.equal(await page.evaluate(() => [document.activeElement?.id, window.composerBlurs].join()), "composer,0");
  await page.keyboard.type("Typed after wake");
  assert.equal(await page.locator(input).textContent(), "Typed after wake");
});
