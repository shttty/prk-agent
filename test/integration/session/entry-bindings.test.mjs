import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fauxAssistantMessage, getCurrentTools } from "@earendil-works/pi-ai";
import { connectGateway } from "../../../src/gateway/socket-client/connect-client.ts";
import { gatewayFixture, text, tool } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";
import { webEvents } from "./shake-web-events.mjs";

const CHECK_IN = { entryId: "qq:bot-1", kind: "qq", label: "Default QQ" };
const SECOND = { entryId: "qq:bot-2", kind: "qq" };
const lastTool = (f, sessionId) => f.state(sessionId).messages.findLast((message) => message.role === "toolResult");

async function bridge(f) {
  const client = await connectGateway(join(f.root, "g.sock"));
  f.onCleanup(() => client.disconnect());
  return client;
}

async function json(f, path, body, status = 200) {
  const response = await fetch(`${f.url}${path}`, body === undefined ? {} : {
    method: "POST", headers: { Origin: f.url, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const value = await response.json();
  assert.equal(response.status, status, JSON.stringify(value));
  return value;
}

test("entry bindings are authoritative across sockets and HTTP; archiving clears all entries", async (t) => {
  const f = await gatewayFixture(t, { web: true });
  await f.stageArtifacts();
  const sessionId = await f.create("Bound session");
  const socket = await bridge(f);
  const events = [];
  socket.onCollectionEvent((event) => { if (event.type === "entry_changed") events.push(event.details); });
  assert.deepEqual((await socket.request("subscribeSessions")).entries, []);
  const initial = await socket.request("entry_check_in", CHECK_IN);
  assert.equal(initial.label, CHECK_IN.label);
  assert.equal(initial.sessionId, null);
  assert(!Number.isNaN(Date.parse(initial.lastSeenAt)));
  assert.deepEqual(events, [initial]);

  const checkedIn = await socket.request("entry_check_in", SECOND);
  assert.equal(checkedIn.label, SECOND.entryId);
  const stream = webEvents(t, `${f.url}/api/sessions/events`);
  try {
    assert.deepEqual((await stream.next()).value.entries, [initial, checkedIn]);
    const path = `/api/entries/${encodeURIComponent(CHECK_IN.entryId)}`;
    const bound = await json(f, `${path}/bind`, { sessionId });
    assert.deepEqual(bound, { ...initial, sessionId });
    const event = (await stream.next()).value;
    assert.equal(event.type, "entry_changed");
    assert(!Number.isNaN(Date.parse(event.timestamp)));
    assert.deepEqual(event.details, bound);
    const renamed = await json(f, `${path}/rename`, { label: "Renamed" });
    assert.equal(renamed.label, "Renamed");
    assert.deepEqual((await stream.next()).value.details, renamed);
    await json(f, `${path}/bind`, { sessionId, entryId: SECOND.entryId }, 400);
    await json(f, `${path}/bind`, { sessionId: "unknown" }, 404);
    const rebound = await socket.request("entry_bind", { entryId: SECOND.entryId, sessionId });
    assert.deepEqual(events.at(-1), rebound, "bound entry update precedes the socket reply");
    const numberOfChanges = events.length;
    assert.deepEqual(await socket.request("entry_bind", { entryId: SECOND.entryId, sessionId }), rebound);
    assert.equal(events.length, numberOfChanges, "same binding does not publish another event");

    const reconnected = await bridge(f);
    const current = await reconnected.request("entry_check_in", { ...CHECK_IN, label: "Do not overwrite" });
    assert.equal(current.label, "Renamed");
    assert.equal(current.sessionId, sessionId);
    assert.deepEqual((await json(f, "/api/entries")).entries, [current, rebound]);
    const persisted = JSON.parse(await readFile(join(f.root, "entry-bindings.json"), "utf8"));
    assert.deepEqual(persisted[CHECK_IN.entryId], { kind: "qq", label: "Renamed", sessionId, lastSeenAt: current.lastSeenAt });

    assert.deepEqual(await f.request("archiveSession", { sessionId, confirm: true }), { ok: true });
    assert.deepEqual((await f.request("workbench")).entries.map(({ sessionId }) => sessionId), [null, null]);
    assert.deepEqual(events.slice(-2).map(({ entryId, sessionId }) => [entryId, sessionId]), [[CHECK_IN.entryId, null], [SECOND.entryId, null]]);
    await json(f, `${path}/bind`, { sessionId }, 404);
  } finally { await stream.return(); }
});

test("entry_send reaches only the checked-in bridge, rejects an offline entry and hides from a child", async (t) => {
  const declarations = [];
  const attempt = { entry: CHECK_IN.entryId, text: "Status from this session" };
  const f = await gatewayFixture(t, { answer(context) {
    const body = text(context.messages.at(-1));
    if (body.includes("# Your assignment\nPROBE_ENTRY_TOOL")) {
      declarations.push(getCurrentTools(context.messages).map(({ name }) => name));
      return tool("entry_send", { entry: SECOND.entryId, text: "A child must not send this." });
    }
    return fauxAssistantMessage("Observed.");
  } });
  await f.stageArtifacts();
  const sessionId = await f.create("Sender");
  const other = await f.create("Bound elsewhere");
  const socket = await bridge(f);
  const old = await bridge(f);
  const outsider = await bridge(f);
  const intended = [], obsolete = [], untargeted = [];
  socket.onEntryEvent((event) => intended.push(event));
  old.onEntryEvent((event) => obsolete.push(event));
  outsider.onEntryEvent((event) => untargeted.push(event));
  await old.request("entry_check_in", CHECK_IN);
  await socket.request("entry_check_in", CHECK_IN);
  await outsider.request("entry_check_in", SECOND);
  await f.request("entry_bind", { entryId: CHECK_IN.entryId, sessionId: other });
  const runTool = async (name, args) => f.complete(sessionId, await f.send(sessionId, `TOOL ${JSON.stringify({ name, args })}`));

  await runTool("entry_send", attempt);
  assert.equal(lastTool(f, sessionId).isError, false);
  assert.deepEqual(await until(() => intended[0], "targeted outbound entry event"), { entryId: attempt.entry, sessionId, label: "Sender", text: attempt.text });
  assert.deepEqual(obsolete, []);
  assert.deepEqual(untargeted, []);
  assert.equal((await f.request("entry_list")).entries[0].sessionId, other);

  old.disconnect();
  await runTool("entry_send", { ...attempt, text: "Second notification" });
  assert.equal(lastTool(f, sessionId).isError, false, "closing the old connection does not retire the new one");
  await until(() => intended[1], "second targeted event");
  await runTool("entry_send", { ...attempt, text: "a".repeat(4001) });
  assert.equal(lastTool(f, sessionId).isError, true);
  await runTool("entry_send", { ...attempt, entry: "qq:never-registered" });
  assert.equal(lastTool(f, sessionId).isError, true);
  assert.match(text(lastTool(f, sessionId)), /not registered/i);
  socket.disconnect();
  await runTool("entry_send", attempt);
  assert.equal(lastTool(f, sessionId).isError, true);
  assert.match(text(lastTool(f, sessionId)), /offline/i);
  assert.equal(intended.length, 2);
  assert.deepEqual(untargeted, []);

  const label = "Child entry probe";
  const context = "Check the tools on the real child model request";
  await runTool("session_spawn", { context, tasks: [{ task: "PROBE_ENTRY_TOOL", label, lifecycle: "persistent", isolated: false }] });
  const [childTools] = await until(() => declarations.length && declarations, "child model tool declarations");
  assert(childTools.includes("session_result"));
  assert(!childTools.includes("entry_send"));
  const child = (await f.request("workbench")).sessions.find((row) => row.label === label).sessionId;
  const denied = await until(() => lastTool(f, child), "child outbound call refused");
  assert.equal(denied.isError, true);
  assert.deepEqual(untargeted, []);
  await f.request("entry_bind", { entryId: SECOND.entryId, sessionId: child });
  await runTool("session_manage", { action: "destroy", sessionId: child });
  assert.equal((await f.request("entry_list")).entries.find(({ entryId }) => entryId === SECOND.entryId).sessionId, null);
});
