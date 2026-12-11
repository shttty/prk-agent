import assert from "node:assert/strict";
import test from "node:test";
import { join } from "node:path";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";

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
    const policies = page.locator('[data-section="delegation-policies"]');
    assert.deepEqual(await policies.locator('[data-builtin="true"]').evaluateAll((rows) => rows.map((row) => row.getAttribute("data-policy-row"))), ["gated", "restrained", "eager", "always", "triage"]);
    assert.equal(await policies.locator('[data-action="delete-policy"]').count(), 0);
    const evidence = process.env.PI_TEST_WEB_EVIDENCE;
    if (evidence) {
      await policies.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(evidence, `after-${phone ? "phone" : "desktop"}.png`) });
    }
    if (!phone) await verifyPolicies({ page, request, sessionId, policies, delegation, gatewayDefaults, evidence });
  });
}

async function verifyPolicies({ page, request, sessionId, policies, delegation, gatewayDefaults, evidence }) {
  const detail = await page.context().browser().newPage({ reducedMotion: "reduce" });
  const detailErrors = [];
  detail.on("pageerror", (error) => detailErrors.push(error.message));
  await detail.goto(page.url());
  await detail.locator("#chat-model-select:not(:disabled)").waitFor();
  const row = detail.locator(`[data-session-id="${sessionId}"]`);
  await row.hover();
  await row.locator('[data-action="session-menu"]').click();
  await detail.locator("#session-settings").click();
  const detailSelect = detail.locator("#chat-delegation-select:not(:disabled)");
  const detailHint = detail.locator("#chat-delegation-hint");
  await detailSelect.click();
  await detail.locator('[data-delegation="always"]').waitFor();
  const customOption = detail.locator('[data-delegation="smart-cascade"]');
  assert.equal(await customOption.count(), 0);

  const save = async () => {
    await policies.locator("#save-delegation-policies").click();
    await page.locator('#derivation-defaults-status[data-status="saved"]').waitFor();
  };
  const always = policies.locator('[data-policy-row="always"]');
  const editor = page.locator("#delegation-policy-editor");
  const apply = async () => {
    await editor.locator("#apply-delegation-policy").click();
    await editor.waitFor({ state: "detached" });
  };
  await always.locator('[data-action="edit-policy"]').click();
  assert.equal(await editor.locator("#delegation-policy-id").isEditable(), false);
  await editor.locator("#delegation-policy-description").fill("Benchmark mode");
  await editor.locator("#delegation-policy-prompt").fill("Follow the benchmark.");
  await editor.locator("#delegation-policy-spawns-mode").selectOption("limited");
  await apply();
  await always.locator('[data-action="reset-policy"]').waitFor();

  const description = "只派给侦察与任务角色。";
  const prompt = "Delegate only to the allowed roles.";
  await policies.locator("#add-delegation-policy").click();
  await editor.locator("#delegation-policy-id").fill("smart-cascade");
  await editor.locator("#delegation-policy-description").fill(description);
  await editor.locator("#delegation-policy-prompt").fill(prompt);
  await editor.locator("#delegation-policy-spawns-mode").selectOption("limited");
  const roles = editor.locator("#delegation-policy-spawns");
  await roles.click();
  await page.locator('[data-policy-role="scout"]').click();
  await page.locator('[data-policy-role="task"]').click();
  await roles.press("Escape");
  await page.locator('[data-policy-role="task"]').waitFor({ state: "hidden" });
  assert.equal(await editor.isVisible(), true, "Escape closes only the role list");
  if (evidence) await page.screenshot({ path: join(evidence, "after-policy-editor.png") });
  await apply();

  const custom = policies.locator('[data-policy-row="smart-cascade"]');
  await delegation.selectOption("smart-cascade");
  await custom.locator('[data-action="delete-policy"]').click();
  await policies.locator('#delegation-policies-error[data-status="error"]').waitFor();
  await custom.waitFor();
  await delegation.selectOption("gated");
  await page.locator('[data-action="edit-role"][data-role="scout"]').click();
  const roleEditor = page.locator("#derivation-role-editor");
  await roleEditor.locator("#role-delegation").selectOption("smart-cascade");
  assert.equal(await roleEditor.locator("#role-delegation-hint").getAttribute("data-delegation-hint"), "smart-cascade");
  await roleEditor.locator("#cancel-derivation-role").click();
  assert.equal(Object.hasOwn((await request("derivationGet")).derivation.delegationPolicies, "smart-cascade"), false);

  await save();
  const saved = (await request("derivationGet")).derivation.delegationPolicies;
  assert.deepEqual(saved["smart-cascade"], { description, prompt, spawns: ["scout", "task"] });
  assert.deepEqual(saved.always, { description: "Benchmark mode", prompt: "Follow the benchmark.", spawns: [] });
  await customOption.waitFor();
  await customOption.click();
  await detail.locator('#chat-delegation-hint[data-delegation-hint="smart-cascade"]').waitFor();

  const blocked = page.waitForResponse((res) => res.url().endsWith("/api/derivation") && res.request().method() === "POST");
  await page.locator('[data-action="delete-role"][data-role="scout"]').click();
  assert.equal((await blocked).status(), 400);
  await page.locator('#derivation-roles-error[data-status="error"]').waitFor();
  assert.equal(Object.hasOwn((await request("derivationGet")).derivation.roles, "scout"), true);

  const updatedDescription = "从已批准的角色中选。";
  await custom.locator('[data-action="edit-policy"]').click();
  await editor.locator("#delegation-policy-description").fill(updatedDescription);
  await apply();
  await save();
  await detailHint.filter({ hasText: updatedDescription }).waitFor();

  await custom.locator('[data-action="delete-policy"]').click();
  await custom.waitFor({ state: "detached" });
  await always.locator('[data-action="reset-policy"]').click();
  await save();
  const restored = (await request("derivationGet")).derivation.delegationPolicies;
  assert.equal(Object.hasOwn(restored, "smart-cascade"), false);
  assert.deepEqual(restored.always, gatewayDefaults.delegationPolicies.always);
  await detailSelect.click();
  await detail.locator('[data-delegation="always"]').waitFor();
  assert.equal(await customOption.count(), 0);
  assert.deepEqual(detailErrors, []);
}
