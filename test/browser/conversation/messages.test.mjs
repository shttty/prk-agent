import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";
import { text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { verifyConversationImages } from "./verify-conversation-images.mjs";
import { verifyPeerMessages } from "./verify-peer-messages.mjs";
import { until } from "../../fixtures/until.mjs";

const idle = "#composer-form:not([data-busy])";
const send = "#send-message";
const input = "#composer";

test("send, observe streamed output, stop, then retry and edit from the original message", async (t) => {
  let calls = 0;
  const f = await browserFixture(t, { config: { session: { workerTools: "direct", idleTimeoutMs: 1_500 } }, rate: 40, answer() {
    calls++;
    return fauxAssistantMessage(calls === 1 ? "Streaming verification ".repeat(300) : "Ready again");
  } });
  const id = await f.create();
  await until(async () => (await f.request("state", { sessionId: id })).state === "sleeping", "sleep before browsing");
  let wakeRequests = 0;
  const wakePath = `**/api/sessions/${id}/wake`;
  const wakeGate = Promise.withResolvers();
  await f.page.route(wakePath, async (route) => {
    wakeRequests++;
    await wakeGate.promise;
    await route.continue();
  });
  await f.open(id);
  const composer = f.page.locator(input);
  try {
    await f.page.locator(`${input}[data-status="sleeping"]`).waitFor();
    assert.equal(wakeRequests, 0, "viewing a sleeping session must not wake it");
    await composer.focus();
    await until(() => wakeRequests === 1, "composer focus posts wake");
    await composer.blur();
    await composer.focus();
    await composer.fill("/");
    const commands = f.page.locator("#native-candidate-list");
    await commands.getByText("/compact", { exact: true }).waitFor();
    assert.equal(await commands.getByText("/reload", { exact: true }).count(), 0);
    await composer.fill("Original question");
    wakeGate.resolve();
    await f.page.locator(`${input}[data-status="idle"]`).waitFor();
    assert.equal(await composer.textContent(), "Original question", "wake keeps the typed draft");
    await composer.blur();
    await composer.focus();
    assert.equal(wakeRequests, 1, "repeated focus or typing must not duplicate wake");
  } finally { wakeGate.resolve(); }
  await f.page.locator(send).click();
  await f.page.locator('#operation-state[data-stage="output"]').waitFor();
  await f.page.locator("#messages").getByText(/Streaming verification/).first().waitFor();
  await f.page.locator("#cancel-operation").click();
  await f.page.locator(idle).waitFor();
  await f.page.locator('.pi-operation-outcome[data-status="cancelled"]').waitFor();
  const user = f.page.locator('.pi-message-user[data-entry-id]').filter({ hasText: "Original question" });
  await user.hover();
  await user.locator('[data-action="retry-message"]').click();
  await f.page.locator("#messages").getByText("Ready again").waitFor();
  await f.page.locator(idle).waitFor();
  assert.equal(calls, 2);
  await user.hover();
  await user.locator('[data-action="edit-message"]').click();
  await f.page.locator('.pi-rerun-dialog [data-action="current"]').click();
  await f.page.waitForFunction(() => document.querySelector("#composer").innerText === "Original question");
  await f.page.locator(input).fill("Revised question");
  await f.page.locator(send).click();
  await f.page.locator('.pi-message-user[data-entry-id]').filter({ hasText: "Revised question" }).waitFor();
  await f.page.locator(idle).waitFor();
  await until(() => calls === 3, "edited prompt reached faux provider");
  assert.equal(text(f.state(id).messages.findLast((item) => item.role === "user")), "Revised question");
  const reply = f.page.locator("#messages .pi-message-assistant").last();
  await reply.hover();
  await reply.locator('[data-action="message-menu"]').click();
  await f.page.locator('[data-action="quote-message"]').click();
  await composer.locator('[data-action="edit-reference"]').click();
  await f.page.locator("#quote-content").fill("Edited excerpt");
  await f.page.locator('[data-action="save-quote"]').click();
  await composer.press("Control+End");
  await f.page.keyboard.insertText("Follow up");
  await f.page.locator(send).click();
  await f.page.locator('#messages [data-action="jump-reference"]').filter({ hasText: "Edited excerpt" }).waitFor();
  const followUp = text(f.state(id).messages.findLast((item) => item.role === "user"));
  assert.match(followUp, /Edited excerpt/);
  assert.doesNotMatch(followUp, /Ready again/);
});

test("send an image with no text and see it in the real conversation", verifyConversationImages);

test("sidebar shows a background child running, then waiting even under its folded parent; its reports stay compact", async (t) => {
  const release = Promise.withResolvers();
  const f = await browserFixture(t, { answer: async (context) => {
    const last = context.messages.at(-1);
    if (last?.role === "toolResult" && last.toolName === "session_spawn") return fauxAssistantMessage("Spawn settled");
    if (text(last) === "Background request") { await release.promise; return fauxAssistantMessage("Child-only full reply"); }
    if (text(last) === "Background provider error") return fauxAssistantMessage([], { stopReason: "error", errorMessage: "401 Unauthorized" });
    return fauxAssistantMessage("Background done");
  } });
  const active = await f.create("Selected");
  const spawn = await f.send(active, `TOOL ${JSON.stringify({ name: "session_spawn", args: { context: "Sidebar verification",
    tasks: [{ task: "Verify a blocked child", label: "Background", lifecycle: "persistent" }],
  } })}`);
  assert.equal((await f.complete(active, spawn)).status, "completed");
  const child = await until(async () => (await f.request("workbench")).sessions.find((item) => item.derivation?.owner === active && item.label === "Background" && item.state === "idle"), "child ready");
  const background = child.sessionId;
  try {
    await f.open(active);
    const parent = f.page.locator(`[data-session-list] [data-session-id="${active}"]`);
    const toggle = parent.locator('[data-action="toggle-session-children"]');
    const row = f.page.locator(`[data-session-list] [data-session-id="${background}"]`);
    const pill = (state) => row.locator(`[data-state="${state}"]`);
    await pill("idle").waitFor();
    const receipt = await f.send(background, "Background request");
    assert(receipt.accepted);
    await pill("running").waitFor();
    await parent.locator('[data-state="background"]').waitFor();
    const composer = f.page.locator(input);
    await composer.fill("Still sendable");
    assert(await f.page.locator(send).isEnabled());
    await composer.clear();
    assert.equal(await f.page.locator(idle).count(), 1);
    release.resolve();
    await pill("done").waitFor();
    assert.equal((await f.complete(background, receipt)).status, "completed");
    assert.equal(await f.page.locator("#messages .pi-message-assistant").getByText("Child-only full reply", { exact: true }).count(), 0);
    assert(new URL(f.page.url()).hash.includes(active));

    await row.locator('[data-action="select-session"]').click();
    await pill("idle").waitFor();
    await parent.locator('[data-action="select-session"]').click();
    await toggle.click();
    await row.waitFor({ state: "detached" });
    const ask = await f.send(background, `TOOL ${JSON.stringify({ name: "ask", args: { questions: [
      { id: "choice", question: "Pick one", options: [{ label: "First" }, { label: "Second" }] },
    ] } })}`);
    assert(ask.accepted);
    const inherited = parent.locator('[data-descendant-state="blocked"] [data-tone="warn"]');
    await inherited.waitFor();
    await parent.locator('[data-state="background"]').waitFor();
    await toggle.click();
    await inherited.waitFor({ state: "detached" });
    await pill("blocked").waitFor();
    const dot = row.locator('[data-session-dot][data-tone="warn"]');
    await dot.waitFor();
    assert(await dot.evaluate((element) => {
      const style = getComputedStyle(element);
      return style.getPropertyValue("--badge-bg").trim() === style.getPropertyValue("--pi-warn-mark").trim();
    }));
    assert(new URL(f.page.url()).hash.includes(active));
    await row.locator('[data-action="select-session"]').click();
    const dialog = f.page.locator('[data-prompt-kind="ask"]');
    // The pending ask, not a spinner, is what the running strip reports; it leads the user to the question.
    const waiting = f.page.locator('#operation-bar:not([hidden]) #operation-state[data-stage="asking"]');
    await waiting.waitFor();
    assert.equal(await f.page.locator('#operation-bar [data-tone="run"]').count(), 0);
    await f.page.locator('#operation-bar [data-tone="warn"]').waitFor();
    await waiting.click();
    assert(await dialog.evaluate((element) => element.contains(document.activeElement)), "the waiting status focuses the ask");
    await dialog.locator('[data-ask-option="0"]').click();
    await dialog.locator('[data-action="ask-submit"]').click();
    await waiting.waitFor({ state: "detached" });
    await pill("blocked").waitFor({ state: "detached" });
    await dot.waitFor({ state: "detached" });
    await pill("idle").waitFor();
    assert.equal((await f.complete(background, ask)).status, "completed");
    await parent.locator('[data-action="select-session"]').click();
    const failed = await f.send(background, "Background provider error");
    assert.equal((await f.complete(background, failed)).status, "failed");
    await pill("stopped").waitFor();
    await row.locator('[data-session-dot][data-tone="error"]').waitFor();
    await toggle.click();
    await parent.locator('[data-descendant-state="stopped"] [data-tone="error"]').waitFor();

    const project = { id: "sidebar-regression", name: "Sidebar regression" };
    await f.request("assignProject", { sessionId: active, project });
    await f.request("assignProject", { sessionId: background, project });
    const loose = await f.create("Loose note");
    await f.page.locator('#management-view-switch input[value="projects"] + label').click();
    const ungrouped = f.page.locator('[data-group-kind="ungrouped"]'), ungroupedFold = ungrouped.locator('[data-action="toggle-session-group"]');
    const group = f.page.locator(`[data-group="${project.id}"]`), fold = group.locator('[data-action="toggle-session-group"]');
    const looseRow = ungrouped.locator(`[data-session-id="${loose}"]`);
    await f.page.locator('[data-group-kind="main"] + [data-group-kind="ungrouped"] + [data-group-kind="project"]').waitFor();
    await looseRow.waitFor();
    // Open groups show their rows, not a count; folded, they report one.
    assert.equal(await ungroupedFold.locator('[data-session-count]').count(), 0);
    await ungroupedFold.click();
    await looseRow.waitFor({ state: "detached" });
    await ungroupedFold.locator('[data-session-count="1"]').waitFor();
    await ungroupedFold.click();
    await looseRow.waitFor();
    await fold.waitFor();
    assert.equal(await group.locator('[data-session-count]').count(), 0);
    assert.ok(await fold.getAttribute('title'));
    await fold.press("Space");
    await group.locator('[data-session-count="2"]').waitFor();
    await group.locator('[data-descendant-state="stopped"]').waitFor();
    await parent.waitFor({ state: "detached" });
    const stoppedFilter = f.page.locator('[data-action="filter-status"][data-status-bucket="stopped"][data-count="1"]');
    await stoppedFilter.click();
    await Promise.all([row.locator('[data-state="stopped"]').waitFor(), looseRow.waitFor({ state: "detached" })]);
    await stoppedFilter.click();
    await Promise.all([parent.waitFor({ state: "detached" }), looseRow.waitFor()]);
    await fold.press("Space");
    await group.locator(`[data-session-id="${active}"][aria-current="true"]`).waitFor();
    await group.locator(".management-group-header-row").hover();
    await group.locator('[data-action="project-menu"]').click();
    await f.page.locator(`[data-action="project-memory"][data-project="${project.id}"]`).click();
    const memory = f.page.locator(`#project-memory[data-project="${project.id}"]`);
    await memory.locator('[data-empty="true"]').waitFor();
    await memory.locator('[data-action="memory-add"]').click();
    await f.page.locator("#memory-content").fill("Project memory entry");
    await f.page.locator("#memory-save").click();
    await memory.locator('[data-memory-entry="0"] [data-field="content"]').filter({ hasText: "Project memory entry" }).waitFor();
    const stored = (await f.request("memoryList", {})).memories.find((item) => item.target === "project" && item.project === project.id);
    assert.deepEqual(stored.entries, ["Project memory entry"]);
    await f.page.locator("#close-management-dialog").click();
    await toggle.press("Space");
    await row.locator('[data-state="stopped"]').waitFor();
    await verifyPeerMessages(f, active, background);
  } finally { release.resolve(); }
});
