import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";

const boxHeight = (locator) => locator.evaluate((element) => element.getBoundingClientRect().height);

test("the directory picker keeps its size while a directory loads and when the listing replaces it", async (t) => {
  const f = await browserFixture(t);
  const tree = join(f.root, "tree");
  await Promise.all(Array.from({ length: 40 }, (_, index) => mkdir(join(tree, `d${String(index).padStart(2, "0")}`, "only"), { recursive: true })));
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  let browses = 0;
  await f.page.route("**/api/targets/browse", async (route) => {
    // The first listing answers at once; the next one waits so the loading state can be measured.
    if (++browses === 2) await held;
    await route.continue();
  });

  await f.open(await f.create());
  await f.page.locator("#open-settings").click();
  await f.page.locator("#open-targets").click();
  await f.page.locator("#add-target").click();
  await f.page.locator("#target-local").check({ force: true });
  await f.page.locator("#inspect-target:not(:disabled)").click();
  await f.page.locator("#target-inspection[data-state=success]").waitFor();
  await f.page.locator("#target-cwd").fill(tree);
  await f.page.locator("#browse-target-directory").click();

  const picker = f.page.locator("#directory-picker");
  const list = picker.locator(".management-directory-list");
  await picker.locator(`[data-action=directory-open][data-path="${join(tree, "d00")}"]`).click();
  await f.page.locator("#directory-picker .management-directory-list[aria-busy=true]").waitFor();
  const loading = { picker: await boxHeight(picker), list: await boxHeight(list) };
  release();
  await picker.locator(`[data-action=directory-open][data-path="${join(tree, "d00", "only")}"]`).waitFor();
  const loaded = { picker: await boxHeight(picker), list: await boxHeight(list) };
  await picker.locator("[data-action=directory-up]").click();
  await picker.locator(`[data-action=directory-open][data-path="${join(tree, "d39")}"]`).waitFor();
  const full = { picker: await boxHeight(picker), list: await boxHeight(list) };

  assert.deepEqual(loading, full, "loading keeps the size of a full listing");
  assert.deepEqual(loaded, full, "a short listing replaces it in place");
});
