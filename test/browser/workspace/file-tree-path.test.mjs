import assert from "node:assert/strict";
import { mkdir, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";

test("file tree rows carry stat metadata and the path bar jumps to a typed directory or file", async (t) => {
  const f = await browserFixture(t);
  const dir = join(f.cwd, "deep", "inner");
  const file = join(dir, "notes.txt");
  await mkdir(dir, { recursive: true });
  await writeFile(file, "typed path\n");
  const id = await f.create();
  await f.open(id);
  const page = f.page;
  if (await page.locator("#toggle-workspace").getAttribute("aria-expanded") !== "true") await page.locator("#toggle-workspace").click();
  const toggle = page.locator("#toggle-tree");
  if (await toggle.isVisible() && await toggle.getAttribute("aria-pressed") !== "true") await toggle.click();
  const panel = page.locator("#files-panel");
  const crumbs = panel.locator(".pi-files-crumbs");
  await panel.locator(`li[data-path="${join(f.cwd, "deep")}"] .pi-files-meta`).waitFor();
  assert.match(await panel.locator(`li[data-path="${join(f.cwd, "deep")}"] .pi-files-perm`).textContent(), /^[-rwx]{9}$/);

  const input = panel.locator(".pi-files-path-input");
  await crumbs.locator('[aria-current="location"]').click();
  assert.equal(await input.inputValue(), f.cwd);
  assert.equal(await input.evaluate((element) => element.selectionEnd - element.selectionStart), f.cwd.length);
  await input.fill(join(f.cwd, "missing"));
  await input.press("Enter");
  await panel.locator(".mantine-Alert-root").waitFor();
  assert.equal(await input.isVisible(), true);
  await input.press("Escape");
  assert.equal(await crumbs.getAttribute("data-abs-path"), f.cwd);

  await crumbs.locator('[aria-current="location"]').click();
  await input.fill(`${file}/`);
  await input.press("Enter");
  // Opening the file may close the popover tree; the listing behind it moved to the file's folder.
  await crumbs.and(page.locator(`[data-abs-path="${dir}"]`)).waitFor({ state: "attached" });
  await panel.locator(`li[data-path="${file}"][aria-current="true"]`).waitFor({ state: "attached" });
  const openTab = page.locator(`.pi-file[data-path="${file}"]`);
  await openTab.waitFor({ state: "attached" });

  // Reopen the directory tree, return to cwd, and recursively delete the non-empty "deep" directory.
  if (await toggle.isVisible() && await toggle.getAttribute("aria-pressed") !== "true") await toggle.click();
  await crumbs.locator('[aria-current="location"]').click();
  await input.fill(f.cwd);
  await input.press("Enter");
  const deepPath = join(f.cwd, "deep");
  const deepRow = panel.locator(`li[data-path="${deepPath}"]`);
  await deepRow.waitFor();
  await deepRow.locator(".pi-files-more").click();
  await page.locator('[data-action="delete"]').click();
  const confirm = page.locator("#confirm-file-delete");
  await confirm.waitFor();
  await confirm.click();
  await deepRow.waitFor({ state: "detached" });
  await openTab.waitFor({ state: "detached" });
  await assert.rejects(stat(deepPath), { code: "ENOENT" });
});
