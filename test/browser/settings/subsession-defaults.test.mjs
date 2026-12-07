import assert from "node:assert/strict";
import test from "node:test";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";

for (const phone of [true, false]) {
  test(`subsession defaults, delegation, capability overrides and role edits survive reopening settings at ${phone ? 390 : 1440}px`, async (t) => {
    const { page, open, create, request } = await browserFixture(t, { phone, init: (page) => page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" }) });
    const settings = async () => {
      if (phone) await page.locator("#open-sidebar").click();
      await page.locator("#open-settings").click();
      await page.locator("#open-subsessions").click();
    };
    const sheet = page.locator('aside[aria-hidden="false"]');
    const openSheet = async (scope) => { await scope.locator('[data-action="open-capabilities"]').click(); await sheet.waitFor(); };
    const closeSheet = async () => { await sheet.locator('button[data-action="close-capabilities"]').click(); await sheet.waitFor({ state: "detached" }); };
    const reveal = (hint) => (phone ? hint.tap() : hint.hover());
    await open(await create());
    await settings();
    const defaults = page.locator('[data-section="derivation-defaults"]');
    const instructions = defaults.locator("#derivation-default-instructions");
    await instructions.waitFor();
    const { defaults: gatewayDefaults, delegation: initialDelegation } = await request("derivationGet");
    assert.equal(initialDelegation, "eager");
    assert.equal(await instructions.inputValue(), gatewayDefaults.defaultInstructions);
    assert.equal(await defaults.locator("#derivation-default-tool-mode").inputValue(), "");

    const delegation = defaults.locator("#derivation-default-delegation");
    const hint = defaults.locator("#derivation-delegation-hint");
    assert.equal(await delegation.inputValue(), "eager");
    await delegation.selectOption("gated");
    assert.equal(await hint.getAttribute("data-delegation-hint"), "gated");
    await reveal(hint);
    const compare = page.locator("[data-delegation-compare]");
    await compare.waitFor();
    assert.equal(await compare.locator(".delegation-compare-row").count(), 3);
    assert.equal(await compare.locator('[data-current="true"] code').innerText(), "gated");
    if (phone) await hint.tap(); else await page.mouse.move(0, 0);
    await compare.waitFor({ state: "hidden" });

    assert.equal(await defaults.locator("#reset-derivation-instructions").count(), 0, "reset is hidden while the default is in place");
    await instructions.fill("Temporary task instructions");
    await defaults.locator("#reset-derivation-instructions").click();
    assert.equal(await instructions.inputValue(), gatewayDefaults.defaultInstructions);

    await openSheet(defaults);
    const panel = sheet.locator("#derivation-default-capabilities");
    for (const kind of ["skills", "plugins", "tools"]) {
      await panel.locator(`#derivation-default-capabilities-tab-${kind}`).click();
      assert.equal(await panel.getAttribute("data-kind"), kind);
    }
    await panel.locator('[data-action="filter-capabilities"]').fill("session_list");
    const tool = panel.locator('[data-capability="tool:session_list"]');
    assert.equal(await panel.locator("[data-capability]").count(), 1, "the filter keeps only matching rows");
    assert.equal(await tool.getAttribute("data-enabled"), "true");
    await tool.locator('[data-stop="off"]').click();
    assert.equal(await tool.getAttribute("data-enabled"), "false");
    await closeSheet();
    assert.equal(await defaults.locator('[data-field="capabilities"]').getAttribute("data-override-count"), "1");

    await defaults.locator("#save-derivation-defaults").click();
    await defaults.locator('#derivation-defaults-status[data-status="saved"]').waitFor();
    const saved = await request("derivationGet");
    assert.equal(saved.delegation, "gated");
    assert.equal(saved.derivation.defaultInstructions, gatewayDefaults.defaultInstructions);
    assert.equal(saved.derivation.defaultCapabilities["tool:session_list"], false);

    await page.locator('[data-action="edit-role"][data-role="small"]').click();
    const editor = page.locator("#derivation-role-editor");
    await editor.waitFor();
    await editor.locator("#role-spawns-limited").selectOption("");
    await editor.locator("#role-delegation").selectOption("restrained");
    assert.equal(await editor.locator("#role-delegation-hint").getAttribute("data-delegation-hint"), "restrained");
    await openSheet(editor);
    const roleTool = sheet.locator('#role-capabilities [data-capability="tool:session_send"]');
    await roleTool.locator('[data-stop="off"]').click();
    await closeSheet();
    assert.equal(await editor.locator('[data-field="capabilities"]').getAttribute("data-override-count"), "1");
    await editor.locator("#save-derivation-role").click();
    await editor.waitFor({ state: "detached" });
    const role = (await request("derivationGet")).derivation.roles.small;
    assert.equal(role.delegation, "restrained");
    assert.equal(role.capabilities["tool:session_send"], false);

    const row = page.locator('[data-role-row="small"]');
    assert.equal(await row.getAttribute("data-delegation"), "restrained");
    await row.locator('[data-action="reset-role"]').click();
    await row.locator('[data-action="reset-role"]').waitFor({ state: "detached" });
    assert.deepEqual((await request("derivationGet")).derivation.roles.small, gatewayDefaults.roles.small);

    await page.locator("#close-settings").click();
    await settings();
    await instructions.waitFor();
    assert.equal(await delegation.inputValue(), "gated");
    assert.equal(await defaults.locator('[data-field="capabilities"]').getAttribute("data-override-count"), "1");
  });
}
