import assert from "node:assert/strict";
import { join } from "node:path";
import { pickSettingsOption } from "../../fixtures/browser/pick-settings-option.mjs";

export async function verifyDelegationPolicies({ page, request, sessionId, policies, delegation, gatewayDefaults, evidence }) {
  const detail = await page.context().browser().newPage({ locale: "zh-CN", reducedMotion: "reduce" });
  const detailErrors = [];
  detail.on("pageerror", (error) => detailErrors.push(error.message));
  await detail.goto(page.url());
  await detail.locator("#chat-model-select:not(:disabled)").waitFor();
  const row = detail.locator(`[data-session-list] [data-session-id="${sessionId}"]`);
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
  await pickSettingsOption(page, editor.locator("#delegation-policy-spawns-mode"), "limited");
  await apply();
  await always.locator('[data-action="reset-policy"]').waitFor();

  const description = "只派给侦察与任务角色。";
  const prompt = "Delegate only to the allowed roles.";
  await policies.locator("#add-delegation-policy").click();
  await editor.locator("#delegation-policy-id").fill("smart-cascade");
  await editor.locator("#delegation-policy-description").fill(description);
  await editor.locator("#delegation-policy-prompt").fill(prompt);
  await pickSettingsOption(page, editor.locator("#delegation-policy-spawns-mode"), "limited");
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
  await pickSettingsOption(page, delegation, "smart-cascade");
  await custom.locator('[data-action="delete-policy"]').click();
  await policies.locator('#delegation-policies-error[data-status="error"]').waitFor();
  await custom.waitFor();
  await pickSettingsOption(page, delegation, "gated");
  await page.locator('[data-action="edit-role"][data-role="scout"]').click();
  const roleEditor = page.locator("#derivation-role-editor");
  await pickSettingsOption(page, roleEditor.locator("#role-delegation"), "smart-cascade");
  assert.equal(await roleEditor.locator("#role-delegation-hint").getAttribute("data-delegation-hint"), "smart-cascade");
  await roleEditor.locator("#cancel-derivation-role").click();
  assert.equal(Object.hasOwn((await request("derivationGet")).derivation.delegationPolicies, "smart-cascade"), false);

  await save();
  const saved = (await request("derivationGet")).derivation.delegationPolicies;
  assert.deepEqual(saved["smart-cascade"], { scope: "session", description, prompt, spawns: ["scout", "task"] });
  assert.deepEqual(saved.always, { scope: "session", description: "Benchmark mode", prompt: "Follow the benchmark.", spawns: [] });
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
