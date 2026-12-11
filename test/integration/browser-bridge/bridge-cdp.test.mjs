import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { WebSocket } from "ws";
import { DEFAULT_HTTP_OPTIONS } from "../../../src/config/http/http-options.ts";
import { startWebServer } from "../../../src/http/listener/start-listener.ts";
import { connectChromiumExtension } from "./connect-chromium-extension.mjs";
import { startChromium } from "./start-chromium.mjs";

test("Playwright drives real Chromium pages through the loopback CDP bridge", { timeout: 30_000 }, async (t) => {
  assert(process.env.PI_TEST_PLAYWRIGHT, "Set PI_TEST_PLAYWRIGHT to playwright-core/index.mjs");
  const { chromium: playwright } = await import(pathToFileURL(process.env.PI_TEST_PLAYWRIGHT));
  const server = await startWebServer({}, { host: "127.0.0.1", port: 0, http: { ...DEFAULT_HTTP_OPTIONS, auth: { enabled: false, rotateOnStart: false } } });
  t.after(() => server.close());
  const chromium = await startChromium(t);
  const { welcome, tab } = await connectChromiumExtension(t, server.url, chromium);
  assert.equal(welcome.type, "welcome");
  assert.equal(welcome.name, "Chromium");
  assert(welcome.browserId);
  const { cdpUrl, wsUrl } = welcome;
  assert.match(cdpUrl, /^http:\/\/127\.0\.0\.1:[1-9]\d*$/, "welcome must advertise a loopback HTTP origin");
  assert.equal(wsUrl, cdpUrl.replace(/^http:/, "ws:") + "/cdp");

  const denied = await fetch(`${cdpUrl}/json/version`, { headers: { Origin: cdpUrl }, signal: AbortSignal.timeout(5000) });
  await denied.arrayBuffer();
  assert.equal(denied.status, 403);
  assert.equal(await websocketStatus(wsUrl, cdpUrl), 403);
  await waitForSharedTab(cdpUrl, tab.targetId);

  const browser = await playwright.connectOverCDP(cdpUrl, { timeout: 5000 });
  t.after(() => browser.close());
  const [context] = browser.contexts();
  assert(context, "Playwright did not expose the bridged default context");
  context.setDefaultTimeout(5000);
  const [page] = context.pages();
  assert(page, "Playwright did not attach the shared tab");
  await page.setContent(`
    <button type="button">Start worker</button><output>Waiting</output>
    <script>
      document.querySelector('button').addEventListener('click', (event) => {
        document.querySelector('output').textContent = event.isTrusted ? 'Trusted click' : 'Synthetic click';
        window.worker = new Worker(URL.createObjectURL(new Blob(['self.onmessage = ({ data }) => self.postMessage(data)'], { type: 'text/javascript' })));
      });
    </script>
  `);
  const button = page.getByRole("button", { name: "Start worker" });
  assert.equal(await button.textContent(), "Start worker");
  const [worker] = await Promise.all([page.waitForEvent("worker"), button.click()]);
  assert.equal(await page.locator("output").textContent(), "Trusted click");
  assert.equal(await page.evaluate(() => document.querySelector("button").tagName), "BUTTON");
  assert.equal(await worker.evaluate(() => self instanceof DedicatedWorkerGlobalScope), true);
  const png = await page.screenshot({ type: "png" });
  assert.deepEqual(png.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

  const existing = new Set((await chromium.listPages()).map(({ id }) => id));
  const created = await context.newPage();
  assert.equal(await created.evaluate(() => location.href), "about:blank");
  const added = (await chromium.listPages()).filter(({ id }) => !existing.has(id));
  assert.equal(added.length, 1, "newPage() must create a real Chromium tab");
  await created.close();
  assert(created.isClosed());
  assert(!(await chromium.listPages()).some(({ id }) => id === added[0].id), "page.close() must remove the real Chromium tab");
  assert(!page.isClosed(), "closing the new tab must leave the shared tab attached");
});

async function waitForSharedTab(cdpUrl, targetId) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const response = await fetch(`${cdpUrl}/json/list`, { signal: AbortSignal.timeout(5000) });
    assert.equal(response.status, 200);
    if ((await response.json()).some(({ id }) => id === targetId)) return;
    await delay(20);
  }
  assert.fail("Loopback CDP did not discover the shared Chromium tab");
}

function websocketStatus(url, origin) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url, { origin, handshakeTimeout: 5000 });
    socket.once("unexpected-response", (_request, response) => {
      response.resume();
      resolve(response.statusCode);
      socket.terminate();
    });
    socket.once("open", () => {
      socket.terminate();
      resolve(101);
    });
    socket.once("error", reject);
  });
}
