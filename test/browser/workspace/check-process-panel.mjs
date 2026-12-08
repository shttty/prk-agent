import assert from "node:assert/strict";

export async function checkProcessPanel(f, id) {
  const { page } = f;
  const section = page.locator("#monitor-processes");
  const sheet = page.locator(".pi-monitor-panel[data-mobile]");
  const assertComposerClearance = async (mode) => {
    const { bottom, top, height } = await sheet.evaluate(async (node) => {
      await Promise.all(node.getAnimations().map((animation) => animation.finished));
      const { bottom, height } = node.getBoundingClientRect();
      const top = document.querySelector(".pi-composer-overlays").getBoundingClientRect().top;
      return { bottom, top, height };
    });
    assert(height > 0 && bottom <= top, `${mode}: monitor ${bottom}px, composer overlays ${top}px, sheet height ${height}px`);
    return { bottom, top, height };
  };
  const code = `import subprocess
processes = [subprocess.Popen(["sleep", "60"]) for _ in range(24)]`;
  const receipt = await f.send(id, `TOOL ${JSON.stringify({ name: "kernel_code", args: { code } })}`);
  assert.equal((await f.complete(id, receipt)).status, "completed");
  await page.locator('#monitor-processes[data-count="24"][data-detached="24"][data-open="false"]').waitFor();
  assert.equal(await section.locator("li").count(), 0);
  assert.equal(f.state(id).state, "idle");
  const row = page.locator(`[data-session-list] [data-session-id="${id}"][data-status="idle"]`);
  await row.locator('[data-state="detached"]').waitFor({ state: "attached" });
  await row.locator('[data-session-dot][data-tone="detached"][data-variant="filled"]').waitFor({ state: "attached" });
  await section.locator('[data-action="toggle-monitor-fold"]').click();
  const processRow = section.locator('li[data-process-owner="detached"]').first();
  await processRow.waitFor();
  assert.equal(await processRow.locator("[title]").getAttribute("title"), "sleep 60");
  assert(await section.locator("ul").evaluate((element) => {
    element.scrollTop = element.scrollHeight;
    return element.scrollTop > 0 && element.clientHeight < element.scrollHeight;
  }));
  await f.open(id);
  await page.locator('#monitor-processes[data-open="true"]').waitFor();
  for (const width of [1920, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    if (width === 390) {
      await page.locator("#theme-toggle").waitFor();
      await page.locator("#composer").fill("第一行草稿\n第二行草稿\n第三行草稿\n第四行草稿");
      await page.locator("#toggle-monitor").click();
    }
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await page.locator(`html[data-mantine-color-scheme="${colorScheme}"]`).waitFor({ state: "attached" });
      assert(await page.locator("#monitor-machine").isVisible());
      assert(await processRow.isVisible());
      assert(await section.evaluate((node) => node.scrollWidth === node.clientWidth), `monitor fits ${width}px ${colorScheme}`);
      const evidence = process.env.PI_TEST_WEB_EVIDENCE;
      if (width === 390 && colorScheme === "light") {
        if (evidence) await page.screenshot({ path: `${evidence}/monitor-sheet.png`, animations: "disabled" });
        const bounds = await assertComposerClearance("collapsed editor");
        if (evidence) console.log("collapsed monitor bounds", bounds);
      }
      assert(await section.locator(".pi-monitor-summary").evaluate((node) => node.getClientRects().length === 1 && node.offsetHeight < 2 * parseFloat(getComputedStyle(node).lineHeight)), `summary is one line at ${width}px`);
    }
  }
  const backdrop = page.locator('[data-action="close-monitor-sheet"]');
  assert(await backdrop.isVisible(), "the open phone monitor has a backdrop");
  await section.locator('[data-action="toggle-monitor-fold"]').click();
  await section.locator('[aria-expanded="false"]').waitFor();
  const composer = page.locator("#composer");
  const { x, y, width, height } = await composer.boundingBox();
  const point = { x: x + width / 2, y: y + height / 2 };
  assert(await backdrop.evaluate((node, { x, y }) => document.elementFromPoint(x, y) === node, point), "the scrim intercepts a tap on the composer");
  await page.mouse.click(point.x, point.y);
  await sheet.waitFor({ state: "hidden" });
  await backdrop.waitFor({ state: "hidden" });
  assert.equal(await composer.evaluate((node) => node === document.activeElement), false);
  await page.waitForFunction(() => !history.state?.piOverlay);
  await page.mouse.click(point.x, point.y);
  assert(await composer.evaluate((node) => node === document.activeElement), "a second tap reaches the composer");
  await page.locator("#composer-expand").click();
  await page.locator("#composer-form[data-expanded]").waitFor();
  const sessionUrl = page.url();
  await page.locator("#toggle-monitor").click();
  await backdrop.waitFor();
  const expandedBounds = await assertComposerClearance("expanded editor");
  if (process.env.PI_TEST_WEB_EVIDENCE) console.log("expanded monitor bounds", expandedBounds);
  await page.waitForFunction(() => history.state?.piOverlay === true);
  await page.evaluate(() => history.back());
  await sheet.waitFor({ state: "hidden" });
  await backdrop.waitFor({ state: "hidden" });
  assert.equal(page.url(), sessionUrl, "Back closes the monitor without leaving the selected session");
  await page.locator("#composer-expand").click();
  await composer.fill("");
  const stop = await f.send(id, `TOOL ${JSON.stringify({ name: "kernel_code", args: { code: "for child in processes:\n    child.terminate()\n    child.wait()" } })}`);
  assert.equal((await f.complete(id, stop)).status, "completed");
  await page.locator("#open-sidebar").click();
  await row.waitFor();
  await row.locator('[data-state="detached"]').waitFor({ state: "detached" });
  await page.keyboard.press("Escape");
  await row.waitFor({ state: "hidden" });
}
