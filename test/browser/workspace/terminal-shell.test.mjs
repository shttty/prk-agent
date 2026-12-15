import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";
import { pickSettingsOption } from "../../fixtures/browser/pick-settings-option.mjs";
import { text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { findFixtureExecutable } from "../../fixtures/gateway/prepare-artifacts.mjs";
import { until } from "../../fixtures/until.mjs";

test("the browser opens a native fish fallback, retains exec errors, and reconnects by generation only", async (t) => {
  const fish = await findFixtureExecutable("fish").catch(() => undefined);
  const f = await browserFixture(t, { config: { session: { workerTools: "direct", capabilities: { "lazy:group:tools:package:<inline:terminals>": false } } } });
  const id = await f.create();
  await f.open(id);
  const terminalTool = async (name, args) => {
    const receipt = await f.send(id, `TOOL ${JSON.stringify({ name, args })}`);
    assert.equal((await f.complete(id, receipt)).status, "completed");
    const result = f.state(id).messages.findLast((message) => message.role === "toolResult");
    assert.equal(result.isError, false, text(result));
    return JSON.parse(text(result));
  };
  const openWorkspace = async () => {
    const toggle = f.page.locator("#toggle-workspace");
    if (await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
  };
  const settings = f.page.locator('section[data-section="terminal-display"]');
  const evidence = process.env.PI_TEST_WEB_EVIDENCE;
  if (evidence) {
    await f.page.locator("#open-settings").click();
    await f.page.locator("#open-appearance").click();
    await settings.screenshot({ path: join(evidence, "after.png"), animations: "disabled" });
    await f.page.locator("#close-settings").click();
  }
  await openWorkspace();
  await f.page.locator('.pi-term[data-shell="shell"] [data-status="connected"]').waitFor();
  const setShells = async (path, fallback) => {
    await f.page.locator("#open-settings").click();
    await f.page.locator("#open-appearance").click();
    await f.page.locator("#setting-terminal-shell").fill(path);
    await f.page.locator("#setting-terminal-fallback-shell").fill(fallback);
    await f.page.locator("#close-settings").click();
  };
  const sockets = [];
  let output = "";
  f.page.on("websocket", (socket) => {
    const url = new URL(socket.url());
    if (!url.pathname.endsWith("/terminals/shell-2/ws")) return;
    sockets.push(url.searchParams);
    socket.on("framereceived", ({ payload }) => {
      const frame = JSON.parse(payload.toString());
      if (frame.type === "snapshot") output = frame.replay;
      if (frame.type === "stdout") output += frame.data;
    });
  });
  const broken = join(f.cwd, "cannot-exec-shell");
  const missing = join(f.cwd, "missing-shell");
  await writeFile(broken, "#!/no/such/interpreter\n", { mode: 0o755 });
  await setShells(broken, "");
  await f.page.locator("#new-terminal").click();
  const terminal = f.page.locator('.pi-term[data-shell="shell-2"]');
  const failure = terminal.locator('[data-status="failed"] [data-terminal-status="error"]');
  await failure.waitFor();
  assert((await failure.textContent()).includes(broken));
  assert.equal(sockets.at(-1).get("shell"), broken);

  const fallback = fish ?? "/bin/sh";
  await setShells(missing, fallback);
  await terminal.locator('[data-action="reopen-terminal"]').click();
  await terminal.locator('[data-status="connected"]').waitFor();
  assert.equal(sockets.at(-1).get("shell"), missing);
  assert.equal(sockets.at(-1).get("fallbackShell"), fallback);
  assert(output.includes(`prk: ${missing} unavailable; using ${fallback}`));

  await t.test("native fish marks, status, and encoded cwd", { skip: fish ? false : "fish is absent from PATH" }, async () => {
    const name = "shell-2";
    await until(() => /\x1b\]133;B(?:\x07|\x1b\\)/u.test(output), "native fish prompt end");
    assert.match(output, /\x1b\]133;A(?:;[^\x07\x1b]*)?(?:\x07|\x1b\\)/u);
    const list = await terminalTool("terminal_list", {});
    assert.equal(list.terminals.find((entry) => entry.name === name).integration, "ready");
    const cwd = join(f.cwd, "终端 space");
    await mkdir(cwd);
    const input = terminal.locator("textarea.xterm-helper-textarea");
    await input.focus();
    await f.page.keyboard.insertText(`cd -- '${cwd}'`);
    await f.page.keyboard.press("Enter");
    await until(() => /\x1b\]7;file:\/\/[^\x07\x1b]*\/%e7%bb%88%e7%ab%af%20space(?:\x07|\x1b\\)/iu.test(output), "fish cwd OSC 7 includes encoded CJK and space");
    const command = await terminalTool("terminal_textsend", { name, text: "false" });
    assert.deepEqual([command.status, command.exit_code, command.cwd], ["done", 1, cwd]);
    await until(() => /\x1b\]133;C(?:;[^\x07\x1b]*)?(?:\x07|\x1b\\)[\s\S]*\x1b\]133;D;1(?:\x07|\x1b\\)/u.test(output), "fish command end frame reaches the browser");
  });
  await f.page.reload();
  await openWorkspace();
  await terminal.locator('[data-status="connected"]').waitFor();
  assert.deepEqual([...sockets.at(-1).keys()], ["generation"]);
  if (evidence) {
    await setShells("", "");
    await f.page.locator("#open-settings").click();
    await f.page.locator("#open-appearance").click();
    await pickSettingsOption(f.page, f.page.locator("#settings-color-scheme"), "dark");
    await f.page.locator('html[data-mantine-color-scheme="dark"]').waitFor();
    await f.page.locator("#close-settings").click();
    await f.page.locator('#toggle-workspace[aria-expanded="true"]').click();
    await f.page.setViewportSize({ width: 390, height: 844 });
    await f.page.locator("#open-sidebar").click();
    await f.page.locator("#open-settings").click();
    await f.page.locator('.pi-settings-shell[data-mode="list"] #open-appearance').click();
    await settings.screenshot({ path: join(evidence, "mobile-dark.png"), animations: "disabled" });
  }
});
