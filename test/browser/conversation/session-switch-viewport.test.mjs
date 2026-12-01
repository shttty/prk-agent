import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";
import { text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

const viewport = "#transcript";
const composer = "#composer";
const latest = "#new-messages";
const heldTurn = "Waiting for the first response token";

function settle(page) {
  return page.evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
  });
}

function distance(page) {
  return page.locator(viewport).evaluate((node) => node.scrollHeight - node.clientHeight - node.scrollTop);
}

function viewportState(page) {
  return page.locator(viewport).evaluate((node) => ({
    top: node.scrollTop,
    gap: node.scrollHeight - node.clientHeight - node.scrollTop,
    arrowVisible: !document.querySelector("#new-messages").hidden,
  }));
}

async function assertAtTail(page, switchKind) {
  await settle(page);
  const state = await viewportState(page);
  assert(state.gap <= 2 || state.arrowVisible, `${switchKind} is away from the tail with no jump arrow: ${JSON.stringify(state)}`);
  assert(state.gap <= 2, `${switchKind} did not follow the tail: ${JSON.stringify(state)}`);
  assert.equal(state.arrowVisible, false, `${switchKind} shows no jump arrow at the tail`);
}

function select(page, id) {
  return page.locator(`[data-session-list] [data-session-id="${id}"] [data-action="select-session"]`).click();
}

test("session switch positions its viewport without inventing new messages", async (t) => {
  const finishReply = Promise.withResolvers();
  const answering = Promise.withResolvers();
  const f = await browserFixture(t, { viewport: { width: 1200, height: 720 }, config: { session: { idleTimeoutMs: 1_500 } },
    async answer(context) {
      if (text(context.messages.at(-1)) === heldTurn) {
        answering.resolve();
        await finishReply.promise;
      }
      return fauxAssistantMessage("Fixture reply.");
    } });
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
  await t.test("first switch to an unopened transcript shows its latest row at the bottom", async () => {
    await assertAtTail(page, "first switch");
    assert.equal(await page.locator(".pi-message-user[data-entry-id]").filter({ hasText: "Fixture turn 13." }).count(), 1);
  });

  await t.test("cached switch follows the tail before the subscription snapshot arrives", async () => {
    await select(page, other);
    const release = Promise.withResolvers();
    const intercepted = Promise.withResolvers();
    await page.route(`**/api/sessions/${id}/events`, async (route) => {
      intercepted.resolve();
      await release.promise;
      await route.continue();
    }, { times: 1 });
    try {
      await select(page, id);
      await intercepted.promise;
      await page.locator(".pi-message-user[data-entry-id]").first().waitFor();
      await assertAtTail(page, "cached switch");
    } finally {
      release.resolve();
    }
  });

  await t.test("first switch to a running transcript follows the tail before the first response token", async () => {
    await select(page, other);
    await page.reload();
    await page.locator("#chat-model-select:not(:disabled)").waitFor();
    const sent = await f.send(id, heldTurn);
    try {
      await answering.promise;
      await select(page, id);
      await page.locator(`${composer}[data-status="running"]`).waitFor();
      await page.locator(".pi-message-user[data-entry-id]").first().waitFor();
      await assertAtTail(page, "running first switch");
      await page.locator(".pi-message-user[data-entry-id]").filter({ hasText: heldTurn }).waitFor();
      await page.locator(viewport).hover();
      await page.mouse.wheel(0, -320);
      const arrow = page.locator(`${latest}[data-kind="away"]`);
      await arrow.waitFor();
      assert((await distance(page)) > 100, "the held turn stays scrollable before the first token");
      await arrow.click();
      await assertAtTail(page, "jump during a running turn");
    } finally {
      finishReply.resolve();
      assert.equal((await f.complete(id, sent)).status, "completed");
    }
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
