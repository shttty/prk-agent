import assert from "node:assert/strict";
import { until } from "../../fixtures/until.mjs";

export async function checkMonitorNavigation(f, id) {
  const { page } = f;
  const toggle = page.locator("#toggle-monitor");
  const backdrop = page.locator('[data-action="close-monitor-sheet"]');
  const panel = page.locator(".pi-monitor-panel[data-mobile]");
  const sessionId = () => new URLSearchParams(new URL(page.url()).hash.slice(1)).get("sessionId");
  const spawn = await f.send(id, `TOOL ${JSON.stringify({ name: "session_spawn", args: { context: "Monitor navigation", tasks: [{ task: "Monitor child", label: "Monitor child", lifecycle: "persistent" }] } })}`);
  assert.equal((await f.complete(id, spawn)).status, "completed");
  const child = await until(async () => (await f.request("workbench")).sessions.find((row) => row.derivation?.owner === id && row.label === "Monitor child"), "monitor child created");

  const prepareDiff = await f.send(id, `TOOL ${JSON.stringify({ name: "kernel_code", args: { code: 'import subprocess\nsubprocess.run(["git", "init", "--quiet"], check=True)\nwrite("monitor-diff.txt", "Monitor diff line\\n")' } })}`);
  assert.equal((await f.complete(id, prepareDiff)).status, "completed");
  await toggle.click();
  await panel.locator('[data-action="open-diff"][data-path="monitor-diff.txt"]').click();
  const workspace = page.locator("#workspace-pane:not([hidden])");
  await workspace.locator('.pi-diff[data-path="monitor-diff.txt"][data-status="ok"][data-source="git"]').waitFor();
  await panel.waitFor({ state: "hidden" });
  await backdrop.waitFor({ state: "hidden" });
  assert.equal(sessionId(), id, "the diff changes the view, not the selected session");
  await workspace.locator("#toggle-workspace").click();

  await toggle.click();
  await panel.locator('#monitor-children [data-action="toggle-monitor-fold"]').click();
  await panel.locator(`[data-action="select-child"][data-child="${child.sessionId}"]`).click();
  await page.waitForURL((url) => new URLSearchParams(url.hash.slice(1)).get("sessionId") === child.sessionId);
  await panel.waitFor({ state: "hidden" });
  await backdrop.waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => Boolean(history.state?.piOverlay)), false, "the child takes the session entry, not the overlay entry");
  assert.equal(sessionId(), child.sessionId);
  await page.goBack();
  console.log(`monitor child, next Back: ${sessionId() === id ? "parent" : sessionId() === child.sessionId ? "child" : page.url()}`);
  await f.request("archiveSession", { sessionId: child.sessionId, confirm: true });
  await f.open(id);
}
