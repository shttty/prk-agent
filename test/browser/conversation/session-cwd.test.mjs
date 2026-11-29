import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";

test("the session menu switches cwd on its own instance and only offers applicable actions", async (t) => {
  const release = Promise.withResolvers();
  const f = await browserFixture(t, { viewport: { width: 1120, height: 820 }, answer: async () => {
    await release.promise;
    return fauxAssistantMessage("Settled");
  } });
  const { page } = f;
  const loose = await f.create("Loose session");
  const member = await f.create("Project session");
  const project = { id: "session-example", name: "Example project" };
  await f.request("assignProject", { sessionId: member, project });
  const cwd = join(f.root, "next");
  await mkdir(cwd);
  await f.open(loose);
  await page.locator('#management-view-switch input[value="projects"] + label').click();
  const row = (id) => page.locator(`[data-session-id="${id}"]`);
  const openMenu = async (id) => {
    await row(id).hover();
    await row(id).locator('[data-action="session-menu"]').click();
    await page.locator('#session-details').waitFor();
  };
  const capture = async (name, selector = ".management-session-dropdown") => {
    const folder = process.env.PI_TEST_WEB_EVIDENCE;
    if (!folder) return;
    await page.waitForFunction((selector) => {
      const surface = document.querySelector(selector);
      return surface && getComputedStyle(surface).opacity === "1";
    }, selector);
    await page.screenshot({ path: join(folder, `after-${name}.png`) });
  };
  await openMenu(loose);
  assert.equal(await page.locator('#set-root-session').isEnabled(), true);
  assert.equal(await page.locator('#set-project-supervisor').count(), 0);
  await capture("non-project-menu");
  await page.keyboard.press("Escape");
  await row(member).locator('[data-role="supervisor"]').waitFor();
  await openMenu(member);
  assert.equal(await page.locator('#set-root-session, #set-project-supervisor').count(), 0);
  await capture("project-menu");
  await page.locator('#switch-session-cwd').click();
  const dialog = page.locator('#management-dialog[data-kind="switch-cwd"] [role="dialog"]');
  await dialog.waitFor();
  await dialog.locator('#browse-retarget-directory:not(:disabled)').waitFor();
  assert.equal(await dialog.locator('#retarget-target').count(), 0);
  assert.equal(await dialog.locator('#retarget-cwd').inputValue(), f.cwd);
  assert.equal(await dialog.locator('#confirm-retarget').isDisabled(), true);
  await capture("switch-cwd-dialog", '[role="dialog"]');
  await dialog.locator('#browse-retarget-directory').click();
  const directory = dialog.locator('#directory-picker');
  await directory.locator(`[data-path="${f.cwd}"]`).waitFor();
  await directory.locator('[data-action="directory-up"]').click();
  await directory.locator(`[data-action="directory-open"][data-path="${cwd}"]`).click();
  await directory.locator(`[data-path="${cwd}"]`).waitFor();
  await directory.locator('[data-action="directory-select"]').click();
  assert.equal(await dialog.locator('#retarget-cwd').inputValue(), cwd);
  const recovery = page.waitForResponse((item) => item.url().endsWith(`/api/sessions/${member}/recover`));
  await dialog.locator('#confirm-retarget').click();
  const recovered = await recovery;
  assert.equal(recovered.status(), 200, await recovered.text());
  assert.deepEqual(recovered.request().postDataJSON(), { mode: "new", target: f.target, cwd });
  await dialog.waitFor({ state: "hidden" });
  await row(member).locator(`[data-action="select-session"][title$="${cwd}"]`).waitFor();
  await openMenu(member);
  await page.locator('#session-details').click();
  await page.locator('#session-cwd').filter({ hasText: cwd }).waitFor();
  await page.locator('#close-session-details').click();
  const receipt = await f.send(member, "Hold the turn open");
  try {
    await row(member).and(page.locator('[data-status="running"]')).waitFor();
    await openMenu(member);
    assert.equal(await page.locator('#switch-session-cwd, #reload-session, #clone-session').count(), 0);
    await page.keyboard.press("Escape");
  } finally {
    release.resolve();
  }
  assert.equal((await f.complete(member, receipt)).status, "completed");

  await f.request("setSessionRoot", { sessionId: loose });
  await row(loose).locator('[data-role="root"]').waitFor();
  await openMenu(loose);
  assert.equal(await page.locator('#set-root-session').count(), 0);
  await page.locator('#project-session').click();
  const projectDialog = page.locator('#management-dialog[data-kind="project"] [role="dialog"]');
  await projectDialog.locator('#project-choice-select').click();
  await page.locator(`[data-project-option="${project.id}"]`).click();
  const assignment = page.waitForResponse((item) => item.url().endsWith(`/api/sessions/${loose}/project`) && item.request().method() === "PATCH");
  await projectDialog.locator('[type="submit"]').click();
  const rejected = await assignment;
  assert.equal(rejected.status(), 400);
  const { code, error } = await rejected.json();
  assert.equal(code, "INVALID_REQUEST");
  await projectDialog.locator('#project-assignment-error').filter({ hasText: error }).waitFor();
  await page.locator('[data-group-kind="ungrouped"]').locator(row(loose)).waitFor();
});
