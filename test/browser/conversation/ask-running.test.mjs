import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";

const questions = [{ id: "choice", question: "Pick one", options: [{ label: "First" }, { label: "Second" }] }];
// The cell yields before it asks, so the answer finishes it and its completion wakes a turn without an operation.
const call = { name: "kernel_code", args: { title: "Ask later",
  code: `import time\ntime.sleep(1)\nprint(gateway.ask(questions=${JSON.stringify(questions)}))` } };

test("the running strip stays after an answered ask while the turn it wakes runs, and goes when it settles", async (t) => {
  const release = Promise.withResolvers();
  let answered = false;
  const f = await browserFixture(t, { config: { terminal: { yieldMs: 0 } }, viewport: { width: 390, height: 844 }, answer: async () => {
    if (answered) await release.promise;
    return fauxAssistantMessage("Reply");
  } });
  try {
    const sessionId = await f.create("Ask then keep running");
    await f.open(sessionId);
    assert((await f.send(sessionId, `TOOL ${JSON.stringify(call)}`)).accepted);
    const dialog = f.page.locator('[data-prompt-kind="ask"]');
    await f.page.locator('#operation-bar:not([hidden]) #operation-state[data-stage="asking"]').waitFor();
    answered = true;
    await dialog.locator('[data-ask-option="0"]').click();
    await dialog.locator('[data-action="ask-submit"]').click();
    await dialog.waitFor({ state: "detached" });
    await f.page.locator('#operation-bar:not([hidden]) #operation-state[data-stage="waiting"]').waitFor();
    assert.equal(await f.page.locator("#composer-form[data-busy]").count(), 1);
    release.resolve();
    await f.page.locator("#operation-bar[hidden]").waitFor({ state: "attached" });
    await f.page.locator("#composer-form:not([data-busy])").waitFor();
  } finally { release.resolve(); }
});
