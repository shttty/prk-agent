import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fauxAssistantMessage, getCurrentSystemMessage, getCurrentTools } from "@earendil-works/pi-ai";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

const project = { id: "fixture-project", name: "Fixture project" };

test("main is a local, persistent space with its own prompt and cross-space handoff", async (t) => {
  const seen = [];
  const f = await gatewayFixture(t, {
    answer(context) {
      seen.push({ body: text(context.messages.at(-1)), sections: getCurrentSystemMessage(context.messages)?.sections, tools: getCurrentTools(context.messages).map(({ name }) => name) });
      return fauxAssistantMessage("Controlled response.");
    },
  });
  await f.stageArtifacts();
  const { session: main } = await f.request("createSession", { main: true, label: "Main chat" });
  const { session: otherMain } = await f.request("createSession", { main: true, target: f.target, label: "Second main" });
  await f.request("modelDefaultsSet", { manual: { model: "verification/faux-alt" } });
  await f.request("modelDefaultsSet", { manual: { thinkingLevel: "low" } });
  const member = await f.create("Existing project session");
  const assign = (sessionId, value) => f.request("assignProject", { sessionId, project: value });
  await assign(member, project);
  await assert.rejects(async () => f.request("createSession", { main: true, project }), { code: "INVALID_REQUEST" });
  await assert.rejects(async () => assign(main.sessionId, project), { code: "INVALID_REQUEST" });
  await assert.rejects(async () => assign(main.sessionId, null), { code: "INVALID_REQUEST" });
  await assert.rejects(async () => f.request("sessionControl", {}), { code: "UNSUPPORTED_METHOD" });
  const mainPath = join(f.root, "main-sessions.json");
  const mainIds = async () => JSON.parse(await readFile(mainPath, "utf8"));
  assert.deepEqual(await mainIds(), [main.sessionId, otherMain.sessionId]);

  const mainConversation = await f.send(main.sessionId, "Observe main.");
  await f.complete(main.sessionId, mainConversation);
  const mainPrompt = seen.find(({ body }) => body === "Observe main.");
  assert.match(mainPrompt.sections.main, /<main>[\s\S]*You are in main/);
  assert.doesNotMatch(mainPrompt.sections.main, /timeout=10|Main has no child sessions/);
  assert.ok(mainPrompt.tools.includes("session_open"));
  assert.ok(mainPrompt.tools.includes("session_spawn"));

  const call = async (sessionId, name, args) => {
    await f.complete(sessionId, await f.send(sessionId, `TOOL ${JSON.stringify({ name, args })}`));
    return f.state(sessionId).messages.findLast((m) => m.role === "toolResult" && m.toolName === name);
  };
  const open = (sessionId, args) => call(sessionId, "session_open", args);
  const forNode = (result) => JSON.parse(text(result));
  assert.equal((await call(member, "session_list", { sessionId: otherMain.sessionId })).isError, true);
  assert.equal((await call(member, "session_send", { to: main.sessionId, message: "Update", expectReply: false })).isError, true);
  const question = forNode(await call(main.sessionId, "session_send", { to: member, message: "Which project?" }));
  assert.equal(forNode(await call(member, "session_send", { to: main.sessionId, message: project.name, replyTo: question.id })).expectReply, false);
  assert.equal(forNode(await call(main.sessionId, "session_list", { sessionId: member })).sessionId, member);
  assert.equal((await open(main.sessionId, { project: "missing", label: "Must not exist", message: "Ignored." })).isError, true);
  assert.equal((await open(main.sessionId, { project: "main", label: "Must not exist", message: "Ignored." })).isError, true);
  await f.request("modelDefaultsSet", { automatic: { thinkingLevel: "high" } });
  const result = await open(main.sessionId, { project: project.name, label: "New handoff", message: "Check the adopted workspace." });
  assert.notEqual(result.isError, true, text(result));
  const { sessionId } = forNode(result);
  await until(() => seen.some(({ body }) => body.includes("Check the adopted workspace.") && body.includes(main.sessionId)), "handoff arrived with sender ID");
  const workbench = await f.request("workbench", {});
  const handed = workbench.sessions.find((row) => row.sessionId === sessionId);
  assert.equal(handed.projectId, project.id);
  assert.equal(handed.main, false);
  assert.equal(handed.derivation, undefined);
  assert.equal(workbench.sessions.some((row) => row.label === "Must not exist"), false);
  assert.equal(workbench.sessions.find((row) => row.sessionId === main.sessionId).main, true);

  const spawned = forNode(await call(member, "session_spawn", { context: "Verification", tasks: [{ task: "Observe child.", label: "Project child", lifecycle: "persistent" }] }));
  const child = spawned.children[0].sessionId;
  const childPrompt = await until(() => seen.find(({ body }) => body.includes("Observe child.")), "child reached its initial turn");
  assert.deepEqual([f.state(sessionId).model, f.state(sessionId).thinkingLevel, f.state(child).thinkingLevel], ["verification/faux-alt", "high", "low"]);
  assert.equal(childPrompt.sections.main, undefined);
  assert.ok(!childPrompt.tools.includes("session_open"));
  await assert.rejects(async () => f.request("manageSession", { sessionId: child, action: "transfer", owner: main.sessionId }), /main session cannot own children/);
  assert.equal((await open(child, { project: null, label: "Must not exist", message: "Ignored." })).isError, true);
  await f.request("manageSession", { sessionId: child, action: "upgrade" });
  await f.complete(child, await f.send(child, "Observe upgraded."));
  assert.ok(seen.find(({ body }) => body.split("\n", 1)[0] === "Observe upgraded.").tools.includes("session_open"));

  await f.request("archiveSession", { sessionId: otherMain.sessionId, confirm: true });
  assert.deepEqual(await mainIds(), [main.sessionId, otherMain.sessionId]);
  await f.request("purgeArchive", { group: otherMain.sessionId, confirm: true });
  assert.deepEqual(await mainIds(), [main.sessionId]);

  const defaultDir = join(f.root, "project-default-dir");
  await mkdir(defaultDir);
  await assert.rejects(async () => f.request("createProject", { name: "Bad", defaultCwd: defaultDir }), { code: "INVALID_REQUEST" });
  const created = await f.request("createProject", { name: "Empty defaults", defaultTarget: f.target, defaultCwd: defaultDir });
  assert.equal(created.defaultTarget, f.target);
  assert.equal(created.defaultCwd, defaultDir);
  await assert.rejects(async () => f.request("createProject", { name: "Empty defaults" }), { code: "INVALID_REQUEST" });
  assert.ok((await f.request("workbench", {})).projects.some((item) => item.id === created.id && item.defaultCwd === defaultDir));
  await f.request("modelDefaultsSet", { automatic: { model: "verification/faux" } });
  const emptyHandoff = await open(main.sessionId, { project: created.name, label: "Defaulted handoff", message: "Use project defaults." });
  assert.notEqual(emptyHandoff.isError, true, text(emptyHandoff));
  const handedRow = (await f.request("workbench", {})).sessions.find((row) => row.sessionId === forNode(emptyHandoff).sessionId);
  assert.equal(handedRow.target, f.target);
  assert.equal(handedRow.cwd, defaultDir);
  assert.deepEqual([f.state(handedRow.sessionId).model, f.state(handedRow.sessionId).thinkingLevel], ["verification/faux", "low"]);
  const cleared = await f.request("updateProjectDefaults", { projectId: created.id, defaultTarget: null, defaultCwd: null });
  assert.equal(cleared.defaultTarget, undefined);
  assert.equal(cleared.defaultCwd, undefined);
  assert.equal((await f.request("workbench", {})).sessions.find((row) => row.sessionId === handedRow.sessionId).cwd, defaultDir);

  const disposable = await f.request("createProject", { name: "Disposable empty" });
  await f.request("renameProject", { projectId: disposable.id, name: "Renamed empty" });
  assert.ok((await f.request("workbench", {})).projects.some((item) => item.id === disposable.id && item.name === "Renamed empty"));
  const archivedEmpty = await f.request("archiveProject", { projectId: disposable.id, confirm: true });
  assert.deepEqual(archivedEmpty.archived, []);
  assert.equal((await f.request("workbench", {})).projects.some((item) => item.id === disposable.id), false);
});
