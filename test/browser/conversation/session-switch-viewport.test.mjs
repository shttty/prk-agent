import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";
import { until } from "../../fixtures/until.mjs";

const viewport = "#transcript";
const composer = "#composer";
const latest = "#new-messages";

function settle(page) {
  return page.evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
  });
}

function distance(page) {
  return page.locator(viewport).evaluate((node) => node.scrollHeight - node.clientHeight - node.scrollTop);
}

function select(page, id) {
  return page.locator(`[data-session-list] [data-session-id="${id}"] [data-action="select-session"]`).click();
}

test("session switch positions its viewport without inventing new messages", async (t) => {
  const f = await browserFixture(t, { viewport: { width: 1200, height: 720 }, config: { session: { idleTimeoutMs: 1_500 } },
    answer: () => fauxAssistantMessage("Fixture reply.") });
  const other = await f.create("Starting conversation");
  const id = await f.create("Conversation with history");
  const { page } = f;
  for (let i = 0; i < 14; i++) {
    const sent = await f.send(id, `Fixture turn ${i}.\n\n${"This is a different line of existing transcript.\n\n".repeat(4)}`);
    assert.equal((await f.complete(id, sent)).status, "completed");
  }
  await f.open(other);
  await select(page, id);
  await page.locator(".pi-message-user[data-entry-id]").first().waitFor();
  await settle(page);
  await t.test("first switch to an unopened transcript shows its latest row at the bottom", async () => {
    const gap = await distance(page);
    assert(gap <= 2, `first switch left a ${gap}px gap below the viewport`);
    assert.equal(await page.locator(".pi-message-user[data-entry-id]").filter({ hasText: "Fixture turn 13." }).count(), 1);
  });

  await t.test("scrolling a short way up from the bottom shows the plain jump arrow", async () => {
    await page.locator(viewport).evaluate((node) => { node.scrollTop = node.scrollHeight; });
    await settle(page);
    assert((await distance(page)) <= 2, "precondition: at the bottom");
    await page.locator(viewport).hover();
    await page.mouse.wheel(0, -48);
    await settle(page);
    const gap = await distance(page);
    assert(gap > 20 && gap < 80, `precondition: wheel moved ${gap}px away`);
    assert(await page.locator(`${latest}[data-kind="away"]`).isVisible(), "plain jump arrow is visible away from the bottom");
  });

  await t.test("waking and typing the first draft do not announce existing history as new", async () => {
    await until(async () => (await f.request("state", { sessionId: id })).state === "sleeping", "session sleeps with existing history");
    await page.locator(`${composer}[data-status="sleeping"]`).waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator(viewport).hover();
    await page.mouse.wheel(0, -440);
    await settle(page);
    assert((await distance(page)) > 100, "precondition: wake occurs while reading above the latest row");
    await page.locator(`${latest}[data-kind="away"]`).waitFor({ timeout: 2000 });
    await page.evaluate(() => {
      const shown = () => Boolean(document.querySelector('#new-messages:not([hidden])[data-kind="new"]'));
      const trace = { shown: shown() };
      const observer = new MutationObserver(() => { trace.shown ||= shown(); });
      observer.observe(document.querySelector("#new-messages"), { attributes: true, attributeFilter: ["data-kind", "hidden"] });
      window.stopWakeNoticeTrace = () => { observer.disconnect(); return trace.shown; };
    });
    await page.locator(composer).fill("Only a draft after waking");
    await page.locator(`${composer}[data-status="idle"]`).waitFor();
    await settle(page);
    assert.equal(await page.locator(composer).inputValue(), "Only a draft after waking");
    assert.equal(await page.evaluate(() => window.stopWakeNoticeTrace()), false, "wake showed a new-message notice without a send");
    assert((await distance(page)) > 100, "wake preserves the reading position above the latest row");
    assert(await page.locator(`${latest}[data-kind="away"]`).isVisible(), "only the plain arrow remains after waking");

    const sent = await f.send(id, "A genuine incoming message");
    assert.equal((await f.complete(id, sent)).status, "completed");
    const notice = page.locator(`${latest}[data-kind="new"]`);
    await notice.waitFor();
    await notice.click();
    await page.locator(latest).waitFor({ state: "hidden" });
    await settle(page);
    assert((await distance(page)) <= 2, "the jump arrow returns to the bottom");
  });

  await t.test("returning to a session left at the bottom follows messages added meanwhile", async () => {
    assert((await distance(page)) <= 2, "precondition: the reader leaves from the bottom");
    const sidebar = page.locator("#open-sidebar");
    await sidebar.click();
    await select(page, other);
    const sent = await f.send(id, "The latest message arrived while the reader was away");
    assert.equal((await f.complete(id, sent)).status, "completed");
    await sidebar.click();
    await select(page, id);
    const row = page.locator(".pi-message-user[data-entry-id]").filter({ hasText: "The latest message arrived while the reader was away" });
    await row.waitFor({ timeout: 3000 });
    await settle(page);
    assert((await distance(page)) <= 2, "returning follows the new tail instead of the old bottom position");
  });
});
