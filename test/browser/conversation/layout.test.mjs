import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage, fauxText, fauxThinking, fauxToolCall } from "@earendil-works/pi-ai";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";
import { pickSettingsOption } from "../../fixtures/browser/pick-settings-option.mjs";
import { text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { until } from "../../fixtures/until.mjs";

const idle = "#composer-form:not([data-busy])";
const stage = (name) => `#operation-state[data-stage="${name}"]`;

test("composer and viewport stay put through send, wait, thinking, output, tool and settlement", async (t) => {
  const release = Promise.withResolvers();
  const f = await browserFixture(t, { rate: 36, config: { session: { workerTools: "direct", soulFile: "prompts/soul.md" } }, answer: async (context) => {
    if (context.messages.at(-1).role === "toolResult") {
      const lastUser = context.messages.findLast((message) => message.role === "user");
      return fauxAssistantMessage(text(lastUser) === "Check folds" ? "Fold final." : "Settled.");
    }
    if (text(context.messages.at(-1)) === "Check folds") return fauxAssistantMessage([
      fauxText("Before tool, always visible."), fauxToolCall("kernel_code", {
        code: "print('🧭')\n[(43, 'first'), (71, 'second')]\nprint('\\n'.join(map(str, range(45))))\n[(72, 'last')]",
      }),
    ], { stopReason: "toolUse" });
    await release.promise;
    return fauxAssistantMessage([
      fauxThinking("Plan verification ".repeat(20)), fauxText("Steady layout ".repeat(20)),
      fauxToolCall("kernel_code", { code: "import asyncio\nawait asyncio.sleep(5)" }),
      fauxText("Same assistant message after the call."),
    ], { stopReason: "toolUse" });
  } });
  await mkdir(join(f.root, "prompts"));
  await writeFile(join(f.root, "prompts", "soul.md"), "Fixture persona.");
  const id = await f.create();
  const gate = Promise.withResolvers();
  try {
    await f.open(id);
    await f.page.locator("#open-settings").click();
    await f.page.locator("#open-appearance").click();
    await f.page.locator("#setting-stream-output").press("Space");
    assert.equal(await f.page.locator("#setting-stream-output").isChecked(), false);
    await f.page.locator("#setting-show-thinking").press("Space");
    assert.equal(await f.page.locator("#setting-show-thinking").isChecked(), false);
    await f.page.locator("#open-soul").click();
    await f.page.locator('#soul-settings[data-configured="true"]').waitFor();
    await f.page.locator("#soul-editor .cm-content").click();
    await f.page.keyboard.press("Control+End");
    await f.page.keyboard.type(" Edited.");
    await f.page.locator("#soul-save").click();
    await f.page.locator('#soul-settings[data-dirty="false"]').waitFor();
    assert.equal((await f.request("soulGet", {})).content, "Fixture persona. Edited.");
    await f.page.locator("#open-tool-library").click();
    await f.page.locator('#tools-sources [data-provider="group:tools:library"][data-count="0"]').waitFor();
    await f.page.locator('[data-provider-section="group:tools:library"] [data-empty="saved"]').waitFor();
    // While the link is down the banner reports it; settings pages wait instead of repeating it, then load on their own.
    await f.page.context().setOffline(true);
    for (const [section, root] of [["#open-memory", "#memory-manager"], ["#open-skill-library", "#settings-content"], ["#open-plugins", "#plugins-manager"]]) {
      await f.page.locator(section).click();
      await f.page.locator(`${root} [data-waiting="link"]`).first().waitFor();
      assert.equal(await f.page.locator("#settings-content [role=alert], #settings-content .mantine-Alert-root").count(), 0, section);
    }
    await f.page.context().setOffline(false);
    await f.page.locator("#plugins-empty").waitFor();
    await f.page.locator("#open-skill-library").click();
    await f.page.locator('#skills-sources [data-provider="group:skills:shared"]').waitFor();
    await f.page.locator("#close-settings").click();
    await f.page.evaluate(() => document.fonts.ready);
    await f.page.locator("#composer").fill("Check layout");
    const captureRing = async (phase) => {
      const input = f.page.locator("#composer");
      await input.blur();
      const box = await f.page.locator("#composer-form").boundingBox();
      const clip = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y) - 2, width: 48, height: 2 };
      const unfocused = await f.page.screenshot({ clip, animations: "disabled" });
      await input.focus();
      const focused = await f.page.screenshot({ clip, animations: "disabled" });
      if (process.env.PI_TEST_WEB_EVIDENCE) await f.page.screenshot({ path: `${process.env.PI_TEST_WEB_EVIDENCE}/composer-${phase}.png`, animations: "disabled" });
      return !focused.equals(unfocused);
    };
    const idleRing = await captureRing("idle");
    const geometry = () => f.page.evaluate(() => ["#composer", "#composer-form", "#transcript"].map((selector) => {
      const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
      return [x, y, width, height];
    }));
    const expected = await geometry();
    const unchanged = async (phase) => {
      const actual = await geometry();
      assert(actual.every((box, index) => box.every((size, axis) => Math.abs(size - expected[index][axis]) < 1)), `${phase}: ${JSON.stringify({ expected, actual })}`);
    };
    await f.page.route(`**/api/sessions/${id}/send`, async (route) => { await gate.promise; await route.continue(); });
    await f.page.locator("#send-message").click();
    await f.page.locator("#messages").getByText("Check layout", { exact: true }).waitFor();
    await unchanged("admission");
    gate.resolve();
    await f.page.locator(stage("waiting")).waitFor();
    const dots = f.page.locator("#messages .pi-waiting-dots");
    await dots.waitFor();
    await unchanged("waiting");
    const waitingRing = await captureRing("waiting");
    assert.deepEqual({ idleRing, waitingRing }, { idleRing: true, waitingRing: true }, "focus must paint the ring above the composer while idle and waiting");
    release.resolve();
    await f.page.locator(stage("thinking")).waitFor();
    await unchanged("thinking");
    const buffered = f.page.locator('.pi-message-assistant[data-text-buffered="true"]');
    assert.equal(await f.page.locator(".pi-thinking").count(), 0);
    await f.page.locator(stage("output")).waitFor();
    await unchanged("output");
    await dots.waitFor({ state: "hidden" });
    await f.page.locator(`${stage("output")} + [data-elapsed-ms]`).waitFor();
    assert.equal(await buffered.locator(".pi-markdown").count(), 0);
    await f.page.locator(stage("tool")).waitFor();
    await unchanged("tool");
    await buffered.locator('[data-tool-name="kernel_code"][data-state="running"]:not([open]) > summary').waitFor();
    await f.page.locator(idle).waitFor();
    await unchanged("settled");
    await f.page.getByText("Settled.", { exact: true }).waitFor();
    await f.page.getByText(/^Steady layout /).waitFor();
    await f.page.getByText("Same assistant message after the call.", { exact: true }).waitFor();
    assert.equal(await f.page.locator(".pi-thinking").count(), 0);

    await f.page.locator("#open-settings").click();
    await f.page.locator("#open-appearance").click();
    await f.page.locator("#setting-show-thinking").press("Space");
    assert.equal(await f.page.locator("#setting-show-thinking").isChecked(), true);
    await f.page.locator("#setting-expand-thinking").press("Space");
    assert.equal(await f.page.locator("#setting-expand-thinking").isChecked(), true);
    await f.page.locator("#close-settings").click();
    await f.page.locator(".pi-thinking[open]").waitFor({ state: "attached" });

    await f.page.locator("#composer").fill("Check folds");
    await f.page.locator("#send-message").click();
    const before = f.page.getByText("Before tool, always visible.", { exact: true });
    const after = f.page.getByText("Fold final.", { exact: true });
    await after.waitFor();
    const turn = f.page.locator(".pi-message-assistant").filter({ has: after });
    const tool = turn.locator('[data-tool-name="kernel_code"][data-state="done"] > summary');
    await before.waitFor();
    await tool.waitFor();
    assert.equal(await turn.locator('[data-turn-fold="segmented"]').count(), 0);
    await tool.press("Enter");
    await turn.locator('[data-section="output"]').waitFor();
    const output = turn.locator('[data-section="output"]');
    await output.getByRole("cell", { name: "last", exact: true }).waitFor();
    await output.locator('[data-action="expand-lines"][data-total-bytes]').click();
    await output.getByRole("cell", { name: "first", exact: true }).waitFor();
    await tool.press("Space");

    await f.page.locator("#open-settings").click();
    await f.page.locator("#open-appearance").click();
    await f.page.locator('#settings-content[data-section="appearance"]').waitFor();
    const visualControls = "#setting-turn-fold-mode, #setting-no-animation, #setting-terminal-cursor-blink, #setting-show-message-images";
    for (const selector of visualControls.split(", ")) await f.page.locator(selector).waitFor();
    await pickSettingsOption(f.page, f.page.locator("#setting-turn-fold-mode"), "whole");
    assert.equal(await f.page.locator("#setting-expand-thinking").isChecked(), false);
    const interim = f.page.locator("#setting-fold-interim-text");
    assert.equal(await interim.isChecked(), false);
    await interim.press("Space");
    await f.page.locator("#close-settings").click();
    await turn.locator('.pi-turn-process[data-turn-fold="whole"]:not([open])').waitFor();
    await before.waitFor({ state: "hidden" });
    await after.waitFor();

    await f.page.locator("#open-settings").click();
    await f.page.locator("#open-appearance").click();
    await pickSettingsOption(f.page, f.page.locator("#setting-turn-fold-mode"), "segmented");
    await f.page.locator("#close-settings").click();
    await turn.locator('[data-turn-fold="interim"] > summary').click();
    await before.waitFor();
    await tool.waitFor();

    // Phone: the model pill's menu also holds thinking and tool mode, and each choice reaches the session.
    await f.page.setViewportSize({ width: 390, height: 844 });
    const pick = async (entry, option) => {
      await f.page.locator("#chat-model-select:not(:disabled)").click();
      if (entry) await f.page.locator(`[data-action="${entry}"]`).click();
      await f.page.locator(option).click();
    };
    await pick(null, '[data-model-option="verification/faux-alt"]');
    await until(() => f.state(id).model === "verification/faux-alt", "phone model choice");
    await pick("open-thinking-levels", '[data-thinking-option="high"]');
    await until(() => f.state(id).thinkingLevel === "high", "phone thinking choice");
    await pick("open-tool-modes", '[data-tool-mode="code"]');
    await until(() => f.state(id).toolMode === "code", "phone tool-mode choice");
    await f.page.locator('#chat-model-select[data-setting-value="verification/faux-alt"]').waitFor();
  } finally { gate.resolve(); release.resolve(); }
});
