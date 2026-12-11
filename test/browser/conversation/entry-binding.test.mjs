import assert from "node:assert/strict";
import { join } from "node:path";
import test from "node:test";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";

const entryId = "qq:fixture";
const firstLabel = "QQ";
const savedLabel = "QQ · 私聊";

for (const phone of [false, true]) {
  test(`main and entry binding across the workbench at ${phone ? 390 : 1440}px`, async (t) => {
    const f = await browserFixture(t, { phone, init: (page) => page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" }) });
    const { page, request } = f;
    const evidence = process.env.PI_TEST_WEB_EVIDENCE;
    const capture = (name) => page.screenshot({ path: join(evidence, name), animations: "disabled", style: '[role="tooltip"] { visibility: hidden }' });
    const ordinary = await f.create("排查部署故障");
    await request("createProject", { name: "Drop destination" });
    await request("entry_check_in", { entryId, kind: "qq", label: firstLabel });
    await request("entry_bind", { entryId, sessionId: ordinary });
    await f.open(ordinary);

    const showSidebar = async () => {
      if (phone && await page.locator("#open-sidebar").getAttribute("aria-expanded") !== "true") await page.locator("#open-sidebar").click();
    };
    const row = (id) => page.locator(`[data-session-list] [data-session-id="${id}"]`);
    const labelIn = (scope, label) => scope.locator("[data-session-entry-labels]").filter({ hasText: label });
    const heading = phone ? page.locator(".topbar-eyebrow:visible") : page.locator("#session-heading");
    await labelIn(heading, firstLabel).waitFor();
    await showSidebar();
    await labelIn(row(ordinary), firstLabel).waitFor();
    const mainGroup = page.locator('[data-group-kind="main"]');
    // Main is an always-expanded hub with a permanently visible create button (no fold toggle or hover gate).
    assert.equal(await mainGroup.locator('[data-action="toggle-session-group"]').count(), 0);
    await mainGroup.locator('[data-action="create-main-session"]').click();
    const create = page.locator('#management-dialog[data-kind="create-main"]');
    const label = create.locator('#create-session-label:not(:disabled)');
    await label.fill("晚间聊天");
    assert.equal(await create.locator("#project-choice-select").count(), 0);
    const creation = page.waitForResponse((res) => res.request().method() === "POST" && new URL(res.url()).pathname === "/api/sessions");
    await create.locator("#confirm-create-session").click();
    const response = await creation;
    assert.equal(response.status(), 201, await response.text());
    assert.equal(response.request().postDataJSON().main, true);
    const { session } = await response.json();
    assert.equal(session.main, true);
    const main = session.sessionId;
    await create.waitFor({ state: "hidden" });
    if (evidence) {
      const notice = page.locator(".workbench-notice button");
      if (await notice.isVisible()) await notice.click();
    }
    await page.locator("#chat-model-select:not(:disabled)").waitFor();
    await showSidebar();
    const mainRow = mainGroup.locator(`[data-session-id="${main}"][data-main="true"]`);
    await mainRow.waitFor();
    assert.equal(await mainGroup.locator(`[data-session-id="${ordinary}"]`).count(), 0);
    await mainRow.locator('[data-action="session-menu"]').click();
    assert.equal(await page.locator("#project-session").count(), 0);
    const bind = page.locator(`[data-action="bind-entry"][data-entry-id="${entryId}"]`);
    if (evidence && phone) {
      await bind.waitFor();
      await capture("after-mobile-menu.png");
    }
    await bind.click();
    await labelIn(mainRow, firstLabel).waitFor();
    await labelIn(row(ordinary), firstLabel).waitFor({ state: "detached" });
    assert.equal((await request("entry_list", {})).entries.find((entry) => entry.entryId === entryId).sessionId, main);

    await page.locator("#open-settings").click();
    await page.locator("#open-entries").click();
    const rename = page.locator(`form[data-entry-id="${entryId}"]`);
    await rename.locator('[data-action="edit-entry-label"]').fill(savedLabel);
    const renaming = page.waitForResponse((res) => res.request().method() === "POST" && new URL(res.url()).pathname === `/api/entries/${encodeURIComponent(entryId)}/rename`);
    await rename.locator('[data-action="save-entry-label"]').click();
    const renamed = await renaming;
    assert(renamed.ok(), await renamed.text());
    assert.equal((await renamed.json()).label, savedLabel);
    if (evidence && phone) await capture("after-mobile-settings.png");
    await page.locator("#close-settings").click();
    await labelIn(heading, savedLabel).waitFor();
    assert.equal((await request("entry_list", {})).entries.find((entry) => entry.entryId === entryId).label, savedLabel);

    if (evidence) {
      assert.equal((await f.complete(main, await f.send(main, "把部署排查交给项目会话，今天先歇一会。"))).status, "completed");
      await page.locator('#messages [data-entry-id]').first().waitFor();
      if (phone) {
        await capture("after-mobile-heading.png");
      } else {
        const monitor = page.locator('.pi-monitor-pill[aria-pressed="true"]');
        if (await monitor.isVisible()) await monitor.click();
        await page.locator(".pi-monitor-title").waitFor({ state: "hidden" });
      }
    }
    await showSidebar();
    await labelIn(mainRow, savedLabel).waitFor();
    if (evidence) {
      await capture(`after-${phone ? "mobile" : "desktop"}.png`);
      await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
      await page.locator('html[data-mantine-color-scheme="dark"]').waitFor({ state: "attached" });
      await capture(`after-${phone ? "mobile" : "desktop"}-dark.png`);
    }
    await page.locator('#management-view-switch input[value="projects"] + label').click();
    await mainRow.waitFor();
    const project = page.locator('[data-group-kind="project"]').first();
    await project.waitFor();
    assert.equal(await mainRow.getAttribute("draggable"), "true");
    const dataTransfer = await page.evaluateHandle(() => new DataTransfer());
    await mainRow.dispatchEvent("dragstart", { dataTransfer });
    await mainGroup.locator('[data-dragging="true"]').waitFor();
    assert.equal(await project.getAttribute("data-droppable"), null, "main cannot be moved into a project");
    await mainRow.dispatchEvent("dragend", { dataTransfer });
    await dataTransfer.dispose();
    await row(ordinary).locator('[data-action="select-session"]').click();
    await request("entry_bind", { entryId, sessionId: ordinary });
    await labelIn(heading, savedLabel).waitFor();
    await showSidebar();
    await labelIn(mainRow, savedLabel).waitFor({ state: "detached" });
    await labelIn(row(ordinary), savedLabel).waitFor();
    if (!phone) {
      await mainRow.dragTo(page.locator("#composer"));
      const chip = page.locator(`.pi-reference-list [data-kind="session"][title*="${main}"]`);
      await chip.locator('[data-action="remove-reference"]').click();
      await chip.waitFor({ state: "detached" });
      const args = { context: "Verify eligible owners", tasks: [{ task: "Stay available.", label: "Owned child", lifecycle: "persistent" }] };
      assert.equal((await f.complete(ordinary, await f.send(ordinary, `TOOL ${JSON.stringify({ name: "session_spawn", args })}`))).status, "completed");
      const { sessions } = await request("workbench", {});
      const child = sessions.find((item) => item.derivation?.owner === ordinary);
      assert(child, "controlled provider created an actual child");
      await row(child.sessionId).locator('[data-action="session-menu"]').click();
      await page.locator("#manage-derived-session").click();
      const owner = page.locator("#derived-owner");
      await owner.waitFor();
      assert.equal(await owner.isDisabled(), true, "main is not an eligible owner");
    }
  });
}
