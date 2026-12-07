import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { parsePeerMessages } from "../../../shared/session-messages/parse-peer-messages.ts";
import { gatewayFixture, text, tool } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

const call = (f, id, name, args) => f.send(id, `TOOL ${JSON.stringify({ name, args })}`);
const row = async (f, id) => (await f.request("workbench")).sessions.find(({ sessionId }) => sessionId === id);
const states = (events, id) => events.filter(({ sessionId, type }) => sessionId === id && ["session_running", "session_background", "session_idle"].includes(type)).map(({ type }) => type.slice(8));
const attach = async (f) => {
  const events = [];
  f.client.onCollectionEvent((event) => events.push(event));
  await f.request("subscribeSessions");
  return events;
};
const notices = (f, owner, target) => f.state(owner).messages.filter(({ role }) => role === "user").flatMap((item) => parsePeerMessages(text(item)) ?? [])
  .filter(({ sender, body }) => sender === target && body.startsWith("[会话状态变化 / ")).map(({ body }) => JSON.parse(body.split("\n")[1]));

test("yielded cells defer idle subscriptions, wake without an idle dip, and can stop without waking", async (t) => {
  const f = await gatewayFixture(t, { config: { terminal: { yieldMs: 0 }, session: { workerTools: "direct", idleTimeoutMs: 600, idleCheckIntervalMs: 100 } }, answer(context) {
    const marker = text(context.messages.at(-1));
    if (marker === "yield controlled cell" || marker === "yield stoppable cell") {
      const gate = join(f.cwd, "finish-cell");
      const code = marker === "yield controlled cell"
        ? `import asyncio\nfrom pathlib import Path\nwhile not Path(${JSON.stringify(gate)}).exists():\n    await asyncio.sleep(0.05)\nprint('cell finished')`
        : "import asyncio\nawait asyncio.sleep(60)";
      return tool("kernel_code", { code });
    }
  } });
  await f.stageArtifacts();
  const events = await attach(f);
  const target = await f.create("Yielded target");
  const { session: { sessionId: watcher } } = await f.request("createSession", { main: true, label: "Watcher" });
  const subscription = await call(f, watcher, "session_subscribe", { action: "subscribe", sessionId: target, events: ["idle"] });
  await f.complete(watcher, subscription);
  const trigger = (message) => f.request("trigger", { sessionId: target, source: "background-fixture", event: "probe", message, wake: true });
  const start = events.length;
  const first = await trigger("yield controlled cell");
  assert.equal((await f.complete(target, first)).status, "completed");
  await until(() => f.state(target).state === "background", "first cell yielded");
  await delay(800); // More than the actual reclamation timeout and check period.
  assert.equal((await row(f, target)).state, "background");
  assert.equal(f.host.session(target).isIdle, false);
  assert(!notices(f, watcher, target).length, "running -> background is not an idle notification");
  const rejected = await f.request("nativeAction", { sessionId: target, requestId: crypto.randomUUID(), action: "reload", args: {} });
  assert.notEqual(rejected.status, "completed");
  await writeFile(join(f.cwd, "finish-cell"), "go");
  const fromWake = await until(() => notices(f, watcher, target)[0], "idle after the cell's completion turn");
  assert.deepEqual([fromWake.previousState, fromWake.outcome], ["running", "completed"]);
  assert.deepEqual(states(events.slice(start), target), ["running", "background", "running", "idle"]);

  const stopStart = events.length;
  const second = await trigger("yield stoppable cell");
  assert.equal((await f.complete(target, second)).status, "completed");
  const { cellId, kernelId } = await until(() => f.state(target).state === "background" && f.state(target).kernel.activeCells[0], "second cell yielded");
  await f.request("kernelInterrupt", { sessionId: target, kernelId, cellId, cellOnly: true });
  const fromStop = await until(() => notices(f, watcher, target)[1], "idle after stopping its last cell");
  assert.deepEqual([fromStop.previousState, fromStop.outcome], ["background", "completed"]);
  assert.deepEqual(states(events.slice(stopStart), target), ["running", "background", "idle"]);
  assert.equal(notices(f, watcher, target).length, 2);
});

test("terminal completion wakes Pi before publishing idle; direct and peer sends still run during background", async (t) => {
  const f = await gatewayFixture(t, { config: {
    terminal: { yieldMs: 300 }, session: { workerTools: "direct", capabilities: { "lazy:group:tools:package:<inline:terminals>": false } },
  } });
  await f.stageArtifacts();
  const events = await attach(f);
  const id = await f.create("Terminal background");
  const peer = await f.create("Peer");
  const gate = join(f.cwd, "finish-command");
  const first = await call(f, id, "terminal_textsend", { text: `while [ ! -e '${gate}' ]; do sleep 0.05; done; printf 'terminal finished\\n'` });
  assert.equal((await f.complete(id, first)).status, "completed");
  await until(() => f.state(id).state === "background", "terminal command still running");
  const direct = await f.send(id, "User while terminal runs");
  assert.equal((await f.complete(id, direct)).status, "completed");
  assert.equal(f.state(id).state, "background");
  const sent = await f.host.session(id).receivePeer({ label: "Peer", sender: peer, messageId: "while-terminal", replyTo: "", expectReply: false, body: "Peer while terminal runs" }, "followUp");
  assert.equal(sent.accepted, true);
  await until(() => f.state(id).recentOperations.some(({ requestIds }) => requestIds.includes("session-message:while-terminal")), "peer turn completed");
  assert.equal(f.state(id).state, "background");
  const compact = await f.send(id, "/compact");
  assert.equal((await f.complete(id, compact)).kind, "compact");
  assert.equal(f.state(id).state, "background");
  const start = events.length;
  await writeFile(gate, "go");
  await until(() => f.state(id).state === "idle" && f.state(id).messages.some(({ customType }) => customType === "terminal-event"), "terminal completed through a Pi turn");
  await until(() => states(events.slice(start), id).at(-1) === "idle", "terminal wake collection edges");
  assert.deepEqual(states(events.slice(start), id), ["running", "idle"]);
});

test("owned active child keeps its parent in background; its idle report wakes the parent with no false idle", async (t) => {
  const release = Promise.withResolvers(), releaseMoved = Promise.withResolvers();
  const f = await gatewayFixture(t, { async answer(context) {
    const prompt = text(context.messages.at(-1));
    if (prompt === "Held child") await release.promise;
    if (prompt === "Move child while running") await releaseMoved.promise;
    return fauxAssistantMessage("Controlled reply.");
  } });
  await f.stageArtifacts();
  const events = await attach(f);
  const parent = await f.create("Owner");
  const spawn = await call(f, parent, "session_spawn", { context: "Watch child background", tasks: [{ task: "initial", label: "Persistent child", lifecycle: "persistent" }] });
  assert.equal((await f.complete(parent, spawn)).status, "completed");
  const { sessionId: child } = await until(async () => (await f.request("workbench")).sessions.find(({ derivation, state }) => derivation?.owner === parent && state === "idle"), "child finished initial assignment");
  await until(() => f.state(parent).state === "idle" && notices(f, parent, child).length === 1, "initial child report handled");
  const receipt = await f.send(child, "Held child");
  try {
    await until(() => states(events, parent).at(-1) === "background", "owner enters background for its child");
    assert.equal((await row(f, parent)).state, "background");
    assert.equal(f.state(parent).operation, undefined);
    assert.equal(f.host.session(parent).isIdle, false);
    const start = events.length;
    release.resolve();
    assert.equal((await f.complete(child, receipt)).status, "completed");
    await until(() => notices(f, parent, child).length === 2 && states(events.slice(start), parent).at(-1) === "idle", "child report ran its owner");
    assert.deepEqual(states(events.slice(start), parent), ["running", "idle"]);

    const newOwner = await f.create("Other owner");
    const moving = await f.send(child, "Move child while running");
    await until(() => f.state(parent).state === "background", "first owner sees the held child");
    await f.request("manageSession", { sessionId: child, action: "transfer", owner: newOwner });
    await until(() => f.state(parent).state === "idle" && f.state(newOwner).state === "background", "active work follows current ownership");
    await f.request("manageSession", { sessionId: child, action: "upgrade" });
    await until(() => f.state(newOwner).state === "idle", "promoted child no longer holds the former owner busy");
    assert.equal(f.state(child).state, "running");
    releaseMoved.resolve();
    assert.equal((await f.complete(child, moving)).status, "completed");
  } finally { release.resolve(); releaseMoved.resolve(); }
});
