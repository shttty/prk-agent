import assert from "node:assert/strict";
import test from "node:test";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";

for (const phone of [true, false]) {
  test(`subsession default capabilities survive reopening settings at ${phone ? 390 : 1440}px`, async (t) => {
    const { page, open, create, request } = await browserFixture(t, { phone, init: (page) => page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" }) });
    const settings = async () => {
      if (phone) await page.locator("#open-sidebar").click();
      await page.locator("#open-settings").click();
      await page.locator("#open-subsessions").click();
    };
    await open(await create());
    await settings();
    const defaults = page.locator('[data-section="derivation-defaults"]');
    const panel = defaults.locator("#derivation-default-capabilities");
    const tab = (kind) => panel.locator(`#derivation-default-capabilities-tab-${kind}`);
    await panel.waitFor();
    const evidence = process.env.PI_TEST_WEB_EVIDENCE;
    if (evidence) await defaults.screenshot({ path: `${evidence}/after-${phone ? 390 : 1440}.png`, animations: "disabled" });
    for (const kind of ["skills", "plugins", "tools"]) {
      await tab(kind).click();
      assert.equal(await panel.getAttribute("data-kind"), kind);
      assert.equal(await tab(kind).getAttribute("aria-selected"), "true");
    }

    const tool = panel.locator('[data-capability="tool:session_list"]');
    assert.equal(await tool.getAttribute("data-enabled"), "true");
    await tool.locator('[data-stop="off"]').click();
    assert.equal(await tool.getAttribute("data-enabled"), "false");
    await defaults.locator("#save-derivation-defaults").click();
    await defaults.locator('#derivation-defaults-status[data-status="saved"]').waitFor();
    assert.equal((await request("derivationGet")).derivation.defaultCapabilities["tool:session_list"], false);

    await page.locator("#close-settings").click();
    await settings();
    await panel.waitFor();
    assert.equal(await tool.getAttribute("data-enabled"), "false");
    assert.equal(await tool.locator('[data-stop="off"]').getAttribute("aria-checked"), "true");
  });
}
