import assert from "node:assert/strict";
import test from "node:test";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";

const viewport = "#transcript";
const turn = "Cached conversation turn";
const user = "#messages .pi-message-user[data-entry-id]";

async function atTop(page) {
  await page.locator(viewport).evaluate((node) => {
    node.dispatchEvent(new WheelEvent("wheel", { deltaY: -1, bubbles: true }));
    node.scrollTop = 0;
  });
}

test("returning to a long session renders its loaded pages before the Gateway subscription answers", async (t) => {
  const f = await browserFixture(t, { config: { session: { workerTools: "direct", localTools: true } }, answer: () => fauxAssistantMessage("Fixture **paragraph** across the projected page. ".repeat(10)) });
  const { page } = f;
  const id = await f.create("Long conversation");
  const other = await f.create("Other conversation");
  const resultFile = join(f.cwd, "tool-result.txt");
  await writeFile(resultFile, Array.from({ length: 45 }, (_, i) => `Full tool result line ${i}`).join("\n"));
  const toolInput = `TOOL ${JSON.stringify({ name: "read", args: { path: resultFile } })}`;
  for (let i = 0; i < 52; i++) {
    assert.equal((await f.complete(id, await f.send(id, i === 1 ? toolInput : `${turn} ${i}.`))).status, "completed");
  }
  await f.open(other);
  const select = (sessionId) => `[data-session-list] [data-session-id="${sessionId}"] [data-action="select-session"]`;
  const oldest = page.locator(user).filter({ hasText: `${turn} 0.` });
  const pager = page.locator('[data-action="load-history"]');
  const eventsPath = `/api/sessions/${id}/events`;
  const historyPath = `/api/sessions/${id}/history-page`;
  const toolPath = `/api/sessions/${id}/tool-content`;
  const tool = page.locator('[data-tool-name="read"]');
  let toolRequests = 0;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  let stream;
  let snapshot;
  const pageRequests = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname === historyPath) pageRequests.push(request);
    if (pathname === toolPath) toolRequests++;
  });
  cdp.on("Network.requestWillBeSent", ({ requestId, request, timestamp }) => {
    if (new URL(request.url).pathname === eventsPath) stream = { requestId, timestamp };
  });
  cdp.on("Network.eventSourceMessageReceived", ({ requestId, eventName, timestamp }) => {
    if (eventName === "snapshot" && stream?.requestId === requestId) snapshot?.resolve(Math.round((timestamp - stream.timestamp) * 1e3));
  });
  const measuredSelect = async () => {
    snapshot = Promise.withResolvers();
    await page.evaluate(({ button, user, turn }) => {
      document.querySelector(button).addEventListener("click", () => {
        const start = performance.now();
        window.switchPaint = new Promise((resolve) => {
          const frame = () => {
            if ([...document.querySelectorAll(user)].some((node) => node.textContent.startsWith(turn))) resolve(Math.round(performance.now() - start));
            else requestAnimationFrame(frame);
          };
          requestAnimationFrame(frame);
        });
      }, { capture: true, once: true });
    }, { button: select(id), user, turn });
    await page.locator(select(id)).click();
    const renderMs = await page.evaluate(() => window.switchPaint);
    const snapshotMs = await snapshot.promise;
    return { renderMs, snapshotMs, renderMinusSnapshotMs: renderMs - snapshotMs };
  };
  const cold = await measuredSelect();
  const response = page.waitForResponse((res) => new URL(res.url()).pathname === historyPath);
  await atTop(page);
  if (!pageRequests.length) await pager.evaluate((button) => button.click());
  const history = await response;
  assert(history.ok());
  assert.equal(await history.finished(), null);
  await pager.waitFor({ state: "detached" });
  const { responseStart, requestStart, responseEnd } = history.request().timing();
  await atTop(page);
  await oldest.waitFor();
  const toolTurn = page.locator(".pi-turn-process").filter({ has: tool });
  await toolTurn.locator(":scope > summary").click();
  await tool.locator(":scope > summary").click();
  assert.equal(await tool.getAttribute("data-content-state"), "preview", await tool.locator(".pi-tool-body").innerText());
  await tool.locator('[data-action="expand-lines"][data-total-bytes]').click();
  await tool.and(page.locator('[data-content-state="loaded"]')).waitFor();
  await page.locator(select(other)).click();
  await oldest.waitFor({ state: "detached" });
  const warm = await measuredSelect();
  t.diagnostic(JSON.stringify({ cold, warm, historyPage: { ttfbMs: Math.round(responseStart - requestStart), completeMs: Math.round(responseEnd - requestStart), requests: pageRequests.length } }));
  await page.locator(select(other)).click();
  const refresh = `${turn} from the Gateway while away.`;
  assert.equal((await f.complete(id, await f.send(id, refresh))).status, "completed");
  const release = Promise.withResolvers();
  const intercepted = Promise.withResolvers();
  await page.route(`**${eventsPath}`, async (route) => {
    intercepted.resolve();
    await release.promise;
    await route.continue();
  }, { times: 1 });
  const priorRequests = pageRequests.length;
  try {
    await page.locator(select(id)).click();
    await intercepted.promise;
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await oldest.count(), 1, "the earlier page is already rendered while the subscription is held");
    assert.equal(await tool.and(page.locator('[data-content-state="loaded"]')).count(), 1, "loaded tool result is already rendered");
    assert.equal(await page.locator(user).filter({ hasText: refresh }).count(), 0);
  } finally {
    release.resolve();
  }
  await page.locator(viewport).evaluate((node) => { node.scrollTop = node.scrollHeight; });
  await page.locator(user).filter({ hasText: refresh }).waitFor();
  await atTop(page);
  await oldest.waitFor();
  await tool.and(page.locator('[data-content-state="loaded"]')).waitFor({ state: "attached" });
  assert.equal(pageRequests.length, priorRequests, "reconciliation retains an overlapping earlier page without fetching it again");
  assert.equal(toolRequests, 1, "only the original expansion fetches the full tool result");
});
