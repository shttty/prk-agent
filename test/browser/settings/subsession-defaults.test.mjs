import assert from "node:assert/strict";
import test from "node:test";
import { join } from "node:path";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";
import { pickSettingsOption } from "../../fixtures/browser/pick-settings-option.mjs";
import { verifyDelegationPolicies } from "./verify-delegation-policies.mjs";

for (const phone of [true, false]) {
  test(`subsession defaults, delegation, capability overrides and role edits survive reopening settings at ${phone ? 390 : 1440}px`, async (t) => {
    const { page, open, create, request } = await browserFixture(t, {
      phone, config: { derivation: { roles: { scout: {} } } },
      init: (page) => page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" }),
    });
    const settings = async () => {
      if (phone) await page.locator("#open-sidebar").click();
      await page.locator("#open-settings").click();
      await page.locator("#open-subsessions").click();
    };
    const sheet = page.locator('aside[aria-hidden="false"]');
    const openSheet = async (scope) => { await scope.locator('[data-action="open-capabilities"]').click(); await sheet.waitFor(); };
    const closeSheet = async () => { await sheet.locator('button[data-action="close-capabilities"]').click(); await sheet.waitFor({ state: "detached" }); };
    const reveal = (hint) => (phone ? hint.tap() : hint.hover());
    const sessionId = await create();
    await open(sessionId);
    await settings();
    assert.deepEqual(await page.locator("#settings-navigation [data-settings-section]").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-settings-section"))), ["general", "appearance", "targets", "artifacts", "provider-auth", "entries", "main-space", "subsessions", "tools", "plugins", "skills", "memory", "soul", "system", "archive"]);
    assert.equal(await page.locator(".pi-settings-nav-group-label").count(), 0);
    const defaults = page.locator('[data-section="derivation-defaults"]');
    const instructions = defaults.locator("#derivation-default-instructions");
    await instructions.waitFor();
    const { defaults: gatewayDefaults, delegation: initialDelegation } = await request("derivationGet");
    assert.equal(initialDelegation, "eager");
    assert.equal(await instructions.inputValue(), gatewayDefaults.defaultInstructions);
    assert.equal(await defaults.locator("#derivation-default-tool-mode").getAttribute("data-value"), "");

    const delegation = defaults.locator("#derivation-default-delegation");
    const hint = defaults.locator("#derivation-delegation-hint");
    assert.equal(await delegation.getAttribute("data-value"), "eager");
    await delegation.click();
    await page.locator('.pi-settings-select-dropdown:visible [role="option"]:has([data-option-value="gated"])').waitFor();
    await page.keyboard.press("Escape");
    await page.locator(".pi-settings-select-dropdown:visible").waitFor({ state: "hidden" });
    assert.equal(await page.locator("#close-settings").isVisible(), true, "Escape closes only the select dropdown");
    await pickSettingsOption(page, delegation, "gated");
    assert.equal(await hint.getAttribute("data-delegation-hint"), "gated");
    await reveal(hint);
    const compare = page.locator("[data-delegation-compare]");
    await compare.waitFor();
    assert.deepEqual(await compare.locator(".delegation-compare-row code").allTextContents(), ["gated", "restrained", "eager", "always", "triage"]);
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
    const visibleTools = await panel.locator("[data-capability]").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-capability")));
    assert.deepEqual(visibleTools.sort(), ["tool:session_list", "tool:session_read_tool"], "the filter matches names and descriptions");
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
    await pickSettingsOption(page, editor.locator("#role-spawns-limited"), "");
    await pickSettingsOption(page, editor.locator("#role-delegation"), "restrained");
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
    assert.equal(await delegation.getAttribute("data-value"), "gated");
    assert.equal(await defaults.locator('[data-field="capabilities"]').getAttribute("data-override-count"), "1");
    const policies = page.locator('[data-section="delegation-policies"]');
    assert.deepEqual(await policies.locator('[data-builtin="true"]').evaluateAll((rows) => rows.map((row) => row.getAttribute("data-policy-row"))), ["gated", "restrained", "eager", "always", "triage"]);
    assert.equal(await policies.locator('[data-action="delete-policy"]').count(), 0);
    const evidence = process.env.PI_TEST_WEB_EVIDENCE;
    if (evidence) {
      await policies.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(evidence, `after-${phone ? "phone" : "desktop"}.png`) });
    }
    if (!phone) await verifyDelegationPolicies({ page, request, sessionId, policies, delegation, gatewayDefaults, evidence });
  });
}
