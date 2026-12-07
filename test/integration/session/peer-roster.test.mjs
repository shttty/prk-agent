import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage, getCurrentSystemMessage } from "@earendil-works/pi-ai";
import { gatewayFixture, text, tool } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

const project = { id: "arp-fixture", name: "ARP fixture" };
const heading = "[同级会话表 / Peer Roster]\n";

function roster(body) {
  return body.includes(heading) ? JSON.parse(body.split(heading).at(-1)) : undefined;
}

function captureRequests() {
  const requests = new Map();
  return {
    remember(context) {
      const body = text(context.messages.at(-1));
      if (context.messages.at(-1)?.role === "user") requests.set(body.split(heading, 1)[0].trimEnd(), context);
      return body;
    },
    wait(input) { return until(() => requests.get(input), `provider saw ${input}`); },
    findHandoff(input) { return until(() => [...requests.entries()].find(([body]) => body.includes(input))?.[1], `provider saw handoff ${input}`); },
    count() { return requests.size; },
  };
}

test("peer roster follows project or sibling scope and reaches every user-input path without rewriting the prefix", async (t) => {
  const held = Promise.withResolvers();
  const steered = Promise.withResolvers();
  t.after(() => { held.resolve(); steered.resolve(); });
  const requests = captureRequests();
  const f = await gatewayFixture(t, { answer(context) {
    const body = requests.remember(context);
    if (body.startsWith("Hold ordinary turn")) return held.promise.then(() => fauxAssistantMessage("First reply."));
    if (body.startsWith("Steered input")) return steered.promise.then(() => fauxAssistantMessage("Steer reply."));
    if (body.startsWith("Open same project")) return tool("session_open", { project: project.name, label: "New project peer", message: "Fresh handoff body." });
    const tasks = body.startsWith("Spawn siblings") ? [
      { task: "Alpha handoff", label: "Alpha child", role: "task", lifecycle: "persistent" },
      { task: "Beta handoff", label: "Beta child", role: "small", lifecycle: "persistent" },
    ] : body.startsWith("Spawn unrelated") ? [{ task: "Other handoff", label: "Other child", lifecycle: "persistent" }] : undefined;
    if (tasks) return tool("session_spawn", { context: "Fixture", tasks });
  } });
  await f.stageArtifacts();
  const actor = await f.create("Project actor");
  const peer = await f.create("Project peer");
  const solo = await f.create("Unclassified");
  const { session: main } = await f.request("createSession", { main: true, label: "Main" });
  const turn = async (id, input) => assert.equal((await f.complete(id, await f.send(id, input))).status, "completed");
  await f.request("assignProject", { sessionId: actor, project });
  await turn(actor, "Initially alone");
  assert.equal(roster(text((await requests.wait("Initially alone")).messages.at(-1))), undefined);

  const beforeChange = requests.count();
  await f.request("assignProject", { sessionId: peer, project });
  await f.request("closeSession", { sessionId: peer });
  assert.equal(requests.count(), beforeChange, "membership and state changes did not send an input");
  await turn(solo, "No unclassified roster");
  await turn(main.sessionId, "No main roster");
  for (const input of ["No unclassified roster", "No main roster"]) {
    assert.equal(roster(text((await requests.wait(input)).messages.at(-1))), undefined);
  }
  assert.equal(requests.count(), beforeChange + 2, "no extra request while the actor was idle");

  const operation = await f.send(actor, "Hold ordinary turn");
  const firstContext = await requests.wait("Hold ordinary turn");
  const firstPrompt = firstContext.messages.at(-1);
  assert.deepEqual(roster(text(firstPrompt)), [{ sessionId: peer, label: "Project peer", state: "closed" }]);
  assert.doesNotMatch(JSON.stringify(getCurrentSystemMessage(firstContext.messages)), /Peer Roster/);

  await f.request("renameSession", { sessionId: peer, label: "Renamed peer" });
  const steer = await f.send(actor, "Steered input", { queue: "steer" });
  assert.equal(steer.operationId, operation.operationId);
  held.resolve();
  const steerContext = await requests.wait("Steered input");
  assert.deepEqual(roster(text(steerContext.messages.at(-1))), [{ sessionId: peer, label: "Renamed peer", state: "closed" }]);
  assert.deepEqual(steerContext.messages.find((message) => text(message).startsWith("Hold ordinary turn")), firstPrompt);

  await f.request("archiveSession", { sessionId: peer, confirm: true });
  const followUp = await f.send(actor, "Follow-up input", { queue: "followUp" });
  assert.equal(followUp.operationId, operation.operationId);
  steered.resolve();
  const followContext = await requests.wait("Follow-up input");
  assert.deepEqual(roster(text(followContext.messages.at(-1))), []);
  assert.deepEqual(followContext.messages.find((message) => text(message).startsWith("Steered input")), steerContext.messages.at(-1));
  assert.equal((await f.complete(actor, operation)).status, "completed");
  await turn(actor, "Still alone");
  assert.equal(roster(text((await requests.wait("Still alone")).messages.at(-1))), undefined);
  assert(f.state(actor).messages.filter(({ role }) => role === "user").every((message) => !text(message).includes(heading)), "persisted user messages are unchanged");

  await turn(actor, "Open same project");
  const handoff = await requests.findHandoff("Fresh handoff body.");
  assert.deepEqual(roster(text(handoff.messages.at(-1)))?.map(({ sessionId, label }) => [sessionId, label]), [[actor, "Project actor"]]);

  const { sessions: topLevel } = await f.request("workbench");
  const otherOwner = topLevel.find(({ label }) => label === "New project peer").sessionId;
  await until(() => !f.state(otherOwner).operation, "handoff settled");
  await turn(otherOwner, "Spawn unrelated");
  await turn(actor, "Spawn siblings");
  const beforeChildren = (await requests.wait("Spawn siblings")).messages.at(-1);
  assert.deepEqual(roster(text(beforeChildren))?.map(({ sessionId }) => sessionId), [otherOwner]);
  const { sessions } = await f.request("workbench");
  const alpha = sessions.find(({ label }) => label === "Alpha child").sessionId;
  const beta = sessions.find(({ label }) => label === "Beta child").sessionId;
  await until(() => !f.state(alpha).operation && !f.state(beta).operation, "both siblings idle");
  await f.request("renameSession", { sessionId: beta, label: "Renamed sibling" });
  await turn(alpha, "Observe sibling scope");
  const context = await requests.wait("Observe sibling scope");
  assert.deepEqual(roster(text(context.messages.at(-1))), [{ sessionId: beta, label: "Renamed sibling", state: "idle", role: "small" }]);

  await until(() => !f.state(actor).operation, "spawn owner idle");
  await turn(actor, "Top-level scope after spawn");
  assert.equal(roster(text((await requests.wait("Top-level scope after spawn")).messages.at(-1))), undefined);
});
