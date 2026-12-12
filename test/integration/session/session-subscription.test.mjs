import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { parsePeerMessages } from "../../../shared/session-messages/parse-peer-messages.ts";
import { parsePeerEntry } from "../../fixtures/gateway/parse-peer-entry.mjs";
import { loadPrkConfig } from "../../../src/config/document/load-prk-config.ts";
import { createGatewayHost } from "../../../src/gateway/host/start-host.ts";
import { gatewayFixture, text, tool } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

const command = (name, args) => `TOOL ${JSON.stringify({ name, args })}`;
const table = async (home) => JSON.parse(await readFile(join(home, "session-subscriptions.json"), "utf8"));
const hook = (f, id, message, wake = false) => f.request("trigger", { sessionId: id, source: "subscriptions-fixture", event: "probe", message, wake });
const notices = (snapshot, target) => snapshot.messages.flatMap(parsePeerEntry)
  .filter(({ body, sender }) => sender === target && body.startsWith("[会话状态变化 / "))
  .map(({ body, expectReply }) => ({ ...JSON.parse(body.split("\n")[1]), expectReply }));

async function call(f, sessionId, name, args) {
  await f.complete(sessionId, await f.send(sessionId, command(name, args)));
  const result = f.state(sessionId).messages.findLast((message) => message.role === "toolResult" && message.toolName === name);
  assert(result, name);
  return result;
}

function unpack(result) {
  assert.equal(result.isError, false, text(result));
  return JSON.parse(text(result));
}

const question = "Which option? " + "长".repeat(300);

test("a main handoff subscribes before the first reply; ask, failure and archive are single edges", async (t) => {
  const firstReply = "回答".repeat(410);
  let holdNotice;
  const f = await gatewayFixture(t, {
    config: { session: { workerTools: "direct", providerRetryGraceMs: 250, inboxMaxChars: 4096 } },
    answer(context) {
      const last = context.messages.at(-1);
      const prompt = text(last);
      if (holdNotice && parsePeerMessages(prompt)?.some(({ sender }) => sender === regular)) {
        return holdNotice.promise.then(() => fauxAssistantMessage("Handled status."));
      }
      if (parsePeerMessages(prompt)?.some(({ body }) => body === "Initial handoff")) return fauxAssistantMessage(firstReply);
      if (prompt === "Ask now") return tool("ask", { questions: [{ id: "choice", question, options: [{ label: "First" }, { label: "Second" }] }] });
      if (prompt === "Permanent failure") return fauxAssistantMessage([], { stopReason: "error", errorMessage: "401 Unauthorized" });
      if (prompt === "Retryable failure") return fauxAssistantMessage([], { stopReason: "error", errorMessage: "429 Too Many Requests" });
      return fauxAssistantMessage("Controlled reply.");
    },
  });
  await f.stageArtifacts();
  const { session: { sessionId: main } } = await f.request("createSession", { main: true, label: "Watch main" });
  const regular = await f.create("Ordinary handoff actor");
  await f.request("assignProject", { sessionId: regular, project: { id: "observer-project", name: "Observers" } });
  const handoff = { project: null, label: "Watched handoff", message: "Initial handoff", subscribe: true };
  const opened = unpack(await call(f, regular, "session_open", { ...handoff, label: "Independent target" }));
  assert.equal(opened.subscribed, true);
  const status = await until(() => notices(f.state(regular), opened.sessionId).find(({ event }) => event === "idle"), "independent handoff status");
  assert.deepEqual(status, { sessionId: opened.sessionId, sessionName: opened.sessionName, event: "idle", state: "idle", at: status.at, expectReply: false });
  await until(() => !f.state(regular).operation, "regular watcher idle");
  assert.equal((await call(f, regular, "session_list", { sessionId: opened.sessionId })).isError, true);
  assert.equal(unpack(await call(f, regular, "session_subscribe", { action: "unsubscribe", sessionId: opened.sessionId })).existed, true);

  const failedHandoff = await call(f, main, "session_open", { ...handoff, label: "Rejected inbox", message: "m".repeat(4097) });
  const retained = (await f.request("workbench")).sessions.find(({ label }) => label === "Rejected inbox");
  assert(retained, "a failed delivery does not undo creation");
  assert.equal(failedHandoff.isError, true);
  assert(text(failedHandoff).includes(retained.sessionId));
  assert.match(text(failedHandoff), /inbox character cap/);
  assert.deepEqual(await table(f.root), []);

  const { sessionId: target, subscribed } = unpack(await call(f, main, "session_open", handoff));
  assert.equal(subscribed, true);
  const received = () => notices(f.state(main), target);
  const first = await until(() => received().find(({ event }) => event === "idle"), "first handoff reply was not missed");
  assert.match(first.at, /^\d{4}-/);
  assert.deepEqual([first.previousState, first.state, first.outcome, first.expectReply], ["running", "idle", "completed", false]);
  assert.equal(first.lastReply, `${firstReply.slice(0, 799)}…`);
  assert.equal(first.lastReplyTruncated, true);
  assert(first.lastReplyEntryId);
  const original = (await table(f.root))[0];
  assert.deepEqual([original.subscriber, original.target, original.events.length], [main, target, 6]);
  const name = await f.send(target, "/name Renamed target");
  assert.equal(name.accepted, undefined, JSON.stringify(name));
  assert.deepEqual(await table(f.root), [original]);

  unpack(await call(f, regular, "session_subscribe", { action: "subscribe", sessionId: target, events: ["blocked", "stopped"] }));
  const watchers = await table(f.root);
  assert.deepEqual(watchers.map(({ subscriber }) => subscriber), [main, regular]);
  const blocked = await hook(f, target, "Ask now");
  const dialog = await until(() => f.state(target).extensionUi?.prompts.find(({ kind }) => kind === "ask"), "target ask");
  const waiting = await until(() => received().find(({ event }) => event === "blocked"), "blocked edge reaches main");
  assert.equal(waiting.asking, true);
  assert.equal(waiting.waitSummary, `${question.slice(0, 299)}…`);
  assert.deepEqual(await table(f.root), watchers);
  const answer = await f.request("nativeAction", { sessionId: target, requestId: crypto.randomUUID(), action: "extension-ui", args: {
    operation: "dialog", id: dialog.id, answers: [{ id: "choice", selected: [0] }],
  } });
  assert.equal(answer.status, "completed");
  assert.equal((await f.complete(target, blocked)).status, "completed");
  await until(() => received().filter(({ event }) => event === "idle").length === 2, "idle after answer");
  assert.deepEqual(received().map(({ event }) => event), ["idle", "blocked", "idle"]);

  for (const [trigger, error] of [["Permanent failure", "401 Unauthorized"], ["Retryable failure", "429 Too Many Requests"]]) {
    const failure = await f.complete(target, await hook(f, target, trigger));
    assert.equal(failure.status, "failed");
    const stopped = await until(() => received().find(({ event, error: summary }) => event === "stopped" && summary?.includes(error)), `stopped for ${error}`);
    assert.equal(stopped.expectReply, false);
  }
  assert.deepEqual(received().map(({ event }) => event), ["idle", "blocked", "idle", "stopped", "stopped"]);
  assert.deepEqual(await table(f.root), watchers);
  await until(() => notices(f.state(regular), target).length === 3 && !f.state(regular).operation, "independent blocked and stopped notices");
  assert.deepEqual(notices(f.state(regular), target).map(({ at, ...status }) => status),
    received().filter(({ event }) => event !== "idle").map(({ sessionId, sessionName, state, event, asking }) => ({
      sessionId, sessionName, state, event, expectReply: false, ...(asking && { asking }),
    })));
  const { toolCallId } = f.state(target).messages.find((message) => message.role === "toolResult" && message.toolName === "ask");
  assert.equal((await call(f, regular, "session_read_tool", { sessionId: target, toolCallId })).isError, true);

  const direct = await f.send(target, "User addresses this target directly");
  assert.equal(direct.accepted, true);
  assert.deepEqual(await table(f.root), []);
  await f.complete(target, direct);
  assert.deepEqual(received().map(({ event }) => event), ["idle", "blocked", "idle", "stopped", "stopped"]);

  const watch = { action: "subscribe", sessionId: target, events: ["closed", "archived"] };
  assert.equal((await call(f, regular, "session_subscribe", { ...watch, sessionId: regular })).isError, true);
  assert.equal((await call(f, regular, "session_subscribe", { ...watch, sessionId: "missing" })).isError, true);
  await until(() => !f.state(main).operation, "main idle after stopped notifications");
  assert.equal((await call(f, main, "session_subscribe", { ...watch, events: ["closed", "closed"] })).isError, true);
  assert.equal((await call(f, main, "session_subscribe", { action: "list", sessionId: target })).isError, true);
  const refreshed = unpack(await call(f, main, "session_subscribe", watch));
  assert.equal(refreshed.sessionName, "Renamed target");
  assert.deepEqual(refreshed.events, watch.events);
  const updated = (await table(f.root))[0];
  unpack(await call(f, main, "session_subscribe", { ...watch, events: ["idle", ...watch.events] }));
  assert.deepEqual(await table(f.root), [{ ...updated, events: ["idle", ...watch.events] }]);
  assert.equal(unpack(await call(f, regular, "session_subscribe", watch)).subscribed, true);

  await f.request("archiveSession", { sessionId: target, confirm: true });
  const archived = await until(() => received().find(({ event }) => event === "archived"), "archive notification");
  assert.equal(archived.unsubscribed, true);
  const peer = await until(() => notices(f.state(regular), target).find(({ event }) => event === "archived"), "peer archive notification");
  assert.deepEqual(peer, { sessionId: target, sessionName: "Renamed target", event: "archived", state: "closed", unsubscribed: true, at: peer.at, expectReply: false });
  assert.deepEqual(received().map(({ event }) => event), ["idle", "blocked", "idle", "stopped", "stopped", "archived"]);
  assert.deepEqual(await table(f.root), []);
  await until(() => !f.state(main).operation, "main idle after archive notification");
  assert.equal((await call(f, main, "session_subscribe", watch)).isError, true);
  assert.deepEqual(unpack(await call(f, main, "session_subscribe", { action: "unsubscribe", sessionId: target })),
    { unsubscribed: true, target, existed: false });

  await until(() => !f.state(regular).operation, "regular watcher idle after archive");
  const spawned = unpack(await call(f, regular, "session_spawn", { context: "Watch owner", tasks: [{ task: "Start", label: "Watcher", lifecycle: "persistent" }] }));
  const child = spawned.children[0].sessionId;
  const reports = () => notices(f.state(regular), child).length;
  const settled = () => f.state(regular).state === "idle" && f.state(child).state === "idle";
  await until(() => reports() === 1 && settled(), "first child report");
  unpack(await call(f, child, "session_subscribe", { action: "subscribe", sessionId: regular, events: ["idle"] }));
  await until(() => reports() === 2 && settled(), "child subscribed and reported");
  await f.complete(regular, await hook(f, regular, "Separate work"));
  await until(() => notices(f.state(child), regular).length === 1 && settled(), "owner and child settle without an echo");
  assert.equal(reports(), 2);
  holdNotice = Promise.withResolvers();
  try {
    await f.complete(regular, await hook(f, regular, "Another task"));
    await until(() => notices(f.state(child), regular).length === 2, "second notice reached child");
    const noticeOperation = f.state(child).operation.operationId;
    const mixed = await f.send(child, "Keep working", { queue: "followUp" });
    assert.equal(mixed.operationId, noticeOperation);
    holdNotice.resolve();
    assert.equal((await f.complete(child, mixed)).status, "completed");
    await until(() => reports() === 3 && settled(), "mixed user work still reports to owner");
  } finally { holdNotice.resolve(); }
});

test("restart prunes missing endpoints, retains valid subscriptions and emits no boot replay", async (t) => {
  const f = await gatewayFixture(t);
  await f.stageArtifacts();
  const { session: { sessionId: main } } = await f.request("createSession", { main: true, label: "Persistent watcher" });
  const target = await f.create("Persistent target");
  const watched = ["idle", "closed"];
  unpack(await call(f, main, "session_subscribe", { action: "subscribe", sessionId: target, events: watched }));
  const observer = await f.create("Independent watcher");
  unpack(await call(f, observer, "session_subscribe", { action: "subscribe", sessionId: target, events: watched }));
  const valid = await table(f.root);
  await f.host.close();
  valid.push({ subscriber: target, target: observer, createdAt: Date.now(), events: ["idle"] });
  await writeFile(join(f.root, "session-subscriptions.json"), JSON.stringify([...valid, { ...valid[0], target: "gone" }]));
  const config = await loadPrkConfig(f.root);
  const restarted = await createGatewayHost({ cwd: f.cwd, home: f.root, config: {
    ...config, monitor: { ...config.monitor, enabled: false }, memory: { ...config.memory, review: false },
    targetCacheRoot: join(f.root, "target"), targetUploadsRoot: join(f.root, "uploads"),
    session: { ...config.session, workerTools: "direct" },
  } }, { runtimeDependencies: { cwd: f.cwd, agentDir: join(f.root, "agent"), modelRuntime: f.modelRuntime } });
  f.onCleanup(() => restarted.close());
  assert.deepEqual(await table(f.root), valid);
  assert.equal(restarted.state(main).state, "sleeping");
  assert.deepEqual(notices(restarted.state(main), target), []);
  const submit = await restarted.session(target).submit({ requestId: crypto.randomUUID(), message: "Post-restart hook", internalNotification: { source: "subscriptions-fixture", event: "probe" } });
  assert.equal(submit.accepted, true);
  assert.equal((await submit.completion).status, "completed");
  const received = () => notices(restarted.state(main), target);
  await until(() => received().find(({ event }) => event === "idle"), "first real post-boot idle edge");
  await until(() => notices(restarted.state(observer), target).length === 1 && restarted.state(observer).state === "idle", "mutual observer settled");
  assert.deepEqual(notices(restarted.state(target), observer), []);
  await restarted.closeSession(target);
  await restarted.closeSession(target);
  await until(() => received().find(({ event }) => event === "closed"), "explicit closed edge");
  assert.deepEqual(received().map(({ event }) => event), ["idle", "closed"]);
  await until(() => notices(restarted.state(observer), target).length === 2, "independent watcher resubscribed");
  assert.deepEqual(notices(restarted.state(observer), target).map(({ event, lastReply }) => [event, lastReply]), [["idle", undefined], ["closed", undefined]]);
  assert.deepEqual(await table(f.root), valid);
});
