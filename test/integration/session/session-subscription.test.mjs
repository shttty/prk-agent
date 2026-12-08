import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { parsePeerMessages } from "../../../shared/session-messages/parse-peer-messages.ts";
import { loadPrkConfig } from "../../../src/config/document/load-prk-config.ts";
import { createGatewayHost } from "../../../src/gateway/host/start-host.ts";
import { gatewayFixture, text, tool } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

const command = (name, args) => `TOOL ${JSON.stringify({ name, args })}`;
const table = async (home) => JSON.parse(await readFile(join(home, "session-subscriptions.json"), "utf8"));
const hook = (f, id, message, wake = false) => f.request("trigger", { sessionId: id, source: "subscriptions-fixture", event: "probe", message, wake });
const notices = (snapshot, target) => snapshot.messages.flatMap((message) => message.role === "user" ? parsePeerMessages(text(message)) ?? [] : [])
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
  const f = await gatewayFixture(t, {
    config: { session: { workerTools: "direct", providerRetryGraceMs: 250, inboxMaxChars: 4096 } },
    answer(context) {
      const last = context.messages.at(-1);
      const prompt = text(last);
      if (last.role === "user" && (parsePeerMessages(prompt) ?? []).some(({ body }) => body === "Initial handoff")) return fauxAssistantMessage(firstReply);
      if (prompt === "Ask now") return tool("ask", { questions: [{ id: "choice", question, options: [{ label: "First" }, { label: "Second" }] }] });
      if (prompt === "Permanent failure") return fauxAssistantMessage([], { stopReason: "error", errorMessage: "401 Unauthorized" });
      if (prompt === "Retryable failure") return fauxAssistantMessage([], { stopReason: "error", errorMessage: "429 Too Many Requests" });
      return fauxAssistantMessage("Controlled reply.");
    },
  });
  await f.stageArtifacts();
  const { session: { sessionId: main } } = await f.request("createSession", { main: true, label: "Watch main" });
  const regular = await f.create("Ordinary handoff actor");
  const handoff = { project: null, label: "Watched handoff", message: "Initial handoff", subscribe: true };
  const refused = await call(f, regular, "session_open", handoff);
  assert.equal(refused.isError, true);
  assert.match(text(refused), /Only a main session/);
  assert(!(await f.request("workbench")).sessions.some(({ label }) => label === handoff.label));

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

  const blocked = await hook(f, target, "Ask now");
  const dialog = await until(() => f.state(target).extensionUi?.prompts.find(({ kind }) => kind === "ask"), "target ask");
  const waiting = await until(() => received().find(({ event }) => event === "blocked"), "blocked edge reaches main");
  assert.equal(waiting.asking, true);
  assert.equal(waiting.waitSummary, `${question.slice(0, 299)}…`);
  assert.deepEqual(await table(f.root), [original]);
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
  assert.deepEqual(await table(f.root), [original]);

  const direct = await f.send(target, "User addresses this target directly");
  assert.equal(direct.accepted, true);
  assert.deepEqual(await table(f.root), []);
  await f.complete(target, direct);
  assert.deepEqual(received().map(({ event }) => event), ["idle", "blocked", "idle", "stopped", "stopped"]);

  const watch = { action: "subscribe", sessionId: target, events: ["closed", "archived"] };
  assert.equal((await call(f, regular, "session_subscribe", watch)).isError, true);
  await until(() => !f.state(main).operation, "main idle after stopped notifications");
  assert.equal((await call(f, main, "session_subscribe", { ...watch, events: ["closed", "closed"] })).isError, true);
  assert.equal((await call(f, main, "session_subscribe", { action: "list", sessionId: target })).isError, true);
  const refreshed = unpack(await call(f, main, "session_subscribe", watch));
  assert.equal(refreshed.sessionName, "Renamed target");
  assert.deepEqual(refreshed.events, watch.events);
  const updated = (await table(f.root))[0];
  unpack(await call(f, main, "session_subscribe", { ...watch, events: ["idle", ...watch.events] }));
  assert.deepEqual(await table(f.root), [{ ...updated, events: ["idle", ...watch.events] }]);

  await f.request("archiveSession", { sessionId: target, confirm: true });
  const archived = await until(() => received().find(({ event }) => event === "archived"), "archive notification");
  assert.equal(archived.unsubscribed, true);
  assert.deepEqual(received().map(({ event }) => event), ["idle", "blocked", "idle", "stopped", "stopped", "archived"]);
  assert.deepEqual(await table(f.root), []);
  await until(() => !f.state(main).operation, "main idle after archive notification");
  assert.equal((await call(f, main, "session_subscribe", watch)).isError, true);
  assert.deepEqual(unpack(await call(f, main, "session_subscribe", { action: "unsubscribe", sessionId: target })),
    { unsubscribed: true, target, existed: false });
});

test("restart prunes missing endpoints, retains valid subscriptions and emits no boot replay", async (t) => {
  const f = await gatewayFixture(t);
  await f.stageArtifacts();
  const { session: { sessionId: main } } = await f.request("createSession", { main: true, label: "Persistent watcher" });
  const target = await f.create("Persistent target");
  const watched = ["idle", "closed"];
  unpack(await call(f, main, "session_subscribe", { action: "subscribe", sessionId: target, events: watched }));
  const [valid] = await table(f.root);
  await f.host.close();
  await writeFile(join(f.root, "session-subscriptions.json"), JSON.stringify([valid, { ...valid, target: "gone" }]));
  const config = await loadPrkConfig(f.root);
  const restarted = await createGatewayHost({ cwd: f.cwd, home: f.root, config: {
    ...config, monitor: { ...config.monitor, enabled: false }, memory: { ...config.memory, review: false },
    targetCacheRoot: join(f.root, "target"), targetUploadsRoot: join(f.root, "uploads"),
    session: { ...config.session, workerTools: "direct" },
  } }, { runtimeDependencies: { cwd: f.cwd, agentDir: join(f.root, "agent"), modelRuntime: f.modelRuntime } });
  f.onCleanup(() => restarted.close());
  assert.deepEqual(await table(f.root), [valid]);
  assert.equal(restarted.state(main).state, "sleeping");
  assert.deepEqual(notices(restarted.state(main), target), []);
  const submit = await restarted.session(target).submit({ requestId: crypto.randomUUID(), message: "Post-restart hook", internalNotification: { source: "subscriptions-fixture", event: "probe" } });
  assert.equal(submit.accepted, true);
  assert.equal((await submit.completion).status, "completed");
  const received = () => notices(restarted.state(main), target);
  await until(() => received().find(({ event }) => event === "idle"), "first real post-boot idle edge");
  await restarted.closeSession(target);
  await restarted.closeSession(target);
  await until(() => received().find(({ event }) => event === "closed"), "explicit closed edge");
  assert.deepEqual(received().map(({ event }) => event), ["idle", "closed"]);
  assert.deepEqual(await table(f.root), [valid]);
});
