import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";
import { installMessageRenderCounter } from "../../fixtures/browser/count-message-renders.mjs";

const idle = "#composer-form:not([data-busy])";

test("typing and settlement do not rerender existing message action rows", async (t) => {
  const release = Promise.withResolvers();
  t.after(() => release.resolve());
  const f = await browserFixture(t, { init: async (page) => { await installMessageRenderCounter(page); await page.clock.install(); },
    answer: async ({ messages }) => {
      if (messages.filter((message) => message.role === "user").length > 52) await release.promise;
      return fauxAssistantMessage("Controlled reply.");
    },
  });
  const id = await f.create();
  for (let i = 0; i < 52; i++) {
    assert.equal((await f.complete(id, await f.send(id, `Historical question ${i} **formatted**`))).status, "completed");
  }
  await f.open(id);
  await f.page.locator("#new-messages").evaluate((button) => button.click());
  await f.page.locator('#messages .pi-message-user[data-entry-id]').filter({ hasText: "Historical question 51" }).waitFor();
  const input = f.page.locator("#composer");
  await input.focus();
  await f.page.clock.pauseAt((await f.page.evaluate(() => Date.now())) + 500);
  await f.page.clock.runFor(32);
  const setupRenders = await f.page.evaluate(() => window.__messageRenders.read().reduce((sum, commit) => sum + (commit.MessageView ?? 0), 0));
  assert(setupRenders >= 5, `counter must observe setup renders, got ${setupRenders}`);
  await f.page.evaluate(() => window.__messageRenders.reset());
  await input.pressSequentially("Compose without touching history");
  assert.equal(await input.inputValue(), "Compose without touching history");
  await f.page.clock.runFor(32);
  const commits = await f.page.evaluate(() => window.__messageRenders.read());
  const compose = commits.filter((event) => event.Composer || event.ComposerDock);
  assert(compose.length > 0, "counter must observe composer renders while typing");
  const history = compose.filter((event) => event.MessageView || event.MessageActions);
  assert.deepEqual(history, [], "typing must not cause commits in existing history");

  await f.page.clock.resume();
  try {
    const buttons = ['[data-action="retry-message"]', '[data-action="edit-message"]'];
    for (const selector of buttons) await f.page.locator(`${selector}:not(:disabled)`).first().waitFor({ state: "attached" });
    const receipt = await f.send(id, "Observe control settlement");
    await f.page.locator('#operation-state[data-stage="waiting"]').waitFor();
    for (const selector of buttons) await f.page.locator(selector).first().waitFor({ state: "detached" });
    await f.page.evaluate(() => window.__messageRenders.reset());
    release.resolve();
    assert.equal((await f.complete(id, receipt)).status, "completed");
    await f.page.locator(idle).waitFor();
    for (const selector of buttons) await f.page.locator(`${selector}:not(:disabled)`).first().waitFor({ state: "attached" });
    const settled = await f.page.evaluate(() => window.__messageRenders.read());
    assert(settled.every((event) => (event.MessageActions ?? 0) <= 2), JSON.stringify(settled));
  } finally { release.resolve(); }
});
