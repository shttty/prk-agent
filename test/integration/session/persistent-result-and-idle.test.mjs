import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import test from "node:test";
import { SessionManager } from "@earendil-works/pi-coding-agent";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { parsePrkConfig } from "../../../src/config/document/parse-prk-config.ts";
import { createGatewayHost } from "../../../src/gateway/host/start-host.ts";
import { RECEIPT_TYPE } from "../../../src/plugins/sessions/derivation-protocol.ts";
import { parsePeerEntry } from "../../fixtures/gateway/parse-peer-entry.mjs";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { preparePeerEntry } from "../../../src/sessions/host/inbox/prepare-peer-entry.ts";
import { kernelCellPresentation } from "../../../web/chat/transcript/tool-calls/kernel-cell/kernel-cell-presentation.ts";
import { until } from "../../fixtures/until.mjs";

const call = (f, id, name, args) => f.send(id, `TOOL ${JSON.stringify({ name, args })}`);
const ownerMessages = (f, owner, child) => f.state(owner).messages.flatMap(parsePeerEntry).filter(({ sender }) => sender === child);

async function spawnPersistent(f, owner, label, isolated = false) {
  const spawn = await call(f, owner, "session_spawn", { context: "Controlled verification", tasks: [{ label, task: label, lifecycle: "persistent", isolated }] });
  assert.equal((await f.complete(owner, spawn)).status, "completed");
  return until(async () => (await f.request("workbench")).sessions.find((row) => row.label === label), "persistent child allocated");
}

test("persistent child results replace only the latest result, keep distinct patches, and report idle or failure per run", async (t) => {
  const draft = "新进度".repeat(350);
  const f = await gatewayFixture(t, { answer(context) {
    const prompt = text(context.messages.at(-1));
    if (prompt.includes("# Your assignment\nPatch child")) return fauxAssistantMessage(draft);
    if (prompt === "Fail this iteration") return fauxAssistantMessage([], { stopReason: "error", errorMessage: "Rework provider failure" });
    if (context.messages.at(-1)?.toolName === "kernel_code") return fauxAssistantMessage("Code callback finished.");
  } });
  await f.stageArtifacts();
  const git = (...args) => execFileSync("git", args, { cwd: f.cwd });
  git("init", "-q"); git("config", "user.name", "Test"); git("config", "user.email", "test@example.com");
  await writeFile(join(f.cwd, "tracked.txt"), "before\n");
  git("add", "tracked.txt"); git("commit", "-qm", "seed");
  const owner = await f.create("Owner");
  const { sessionId: child, cwd } = await spawnPersistent(f, owner, "Patch child", true);
  const messages = () => ownerMessages(f, owner, child);
  const kind = (prefix) => messages().filter(({ body }) => body.startsWith(prefix));
  const idle = () => kind(`[session status / target=${child} / event=idle / no-result]`);
  const results = () => kind("[child result").map(({ body }) => JSON.parse(body.split("\n")[1]).result);
  const notice = await until(() => idle()[0], "owner received the child's empty idle notification");
  assert.equal(notice.expectReply, false);
  const payload = JSON.parse(notice.body.split("\n")[1]);
  assert.equal(payload.event, "idle");
  assert.equal(payload.outcome, "completed");
  assert.equal(payload.resultSubmitted, false);
  assert.equal(payload.reason, "idle_without_result");
  assert.equal(payload.lastReply, draft.slice(0, 799) + "…");
  assert.equal(payload.lastReplyTruncated, true);
  assert(payload.lastReplyEntryId);

  const submit = async (summary, artifacts = []) => {
    const job = await call(f, child, "session_result", { summary, artifacts });
    assert.equal((await f.complete(child, job)).resultSubmitted, true);
    return JSON.parse(text(f.state(child).messages.findLast(({ role }) => role === "toolResult")));
  };
  const tracked = join(cwd, "tracked.txt");
  await writeFile(tracked, "initial change\n");
  const first = await submit("first result");
  assert.equal(basename(first.patch.path), `${child}-${first.resultId}.patch`);
  assert.match(await readFile(first.patch.path, "utf8"), /^\+initial change$/m);
  await until(() => results().length === 1, "first result arrived");

  const failing = await f.send(child, "Fail this iteration");
  assert.equal((await f.complete(child, failing)).status, "failed");
  const failed = await until(() => kind("[child run failed")[0], "failure still reaches owner after prior delivery");
  assert.match(failed.body, /Rework provider failure/);
  await writeFile(tracked, "reworked\n");
  const second = await submit("reworked result", [first.patch.path]);
  assert.notEqual(second.resultId, first.resultId);
  assert.equal(basename(second.patch.path), `${child}-${second.resultId}.patch`);
  assert.match(await readFile(second.patch.path, "utf8"), /^\+reworked$/m);
  assert.match(await readFile(first.patch.path, "utf8"), /^\+initial change$/m);
  await until(() => results().length === 2, "second result arrived");
  assert.deepEqual(results()[1].artifacts, [second.patch.path]);
  assert(results()[1].finishedAt > results()[0].finishedAt);

  const changeMode = await f.request("nativeAction", { sessionId: child, requestId: crypto.randomUUID(), action: "tool-mode", args: { mode: "code" } });
  assert.equal(changeMode.status, "completed");
  const code = `result = gateway.session_result(summary="reworked result")\nassert result["resultId"] == "${second.resultId}"`;
  const idem = await call(f, child, "kernel_code", { code });
  assert.equal((await f.complete(child, idem)).resultSubmitted, true);
  assert.equal(f.state(child).messages.findLast(({ role }) => role === "toolResult").isError, false);
  assert.equal(results().length, 2);
  assert.equal(idle().length, 1);

  const changeBack = await f.request("nativeAction", { sessionId: child, requestId: crypto.randomUUID(), action: "tool-mode", args: { mode: "direct" } });
  assert.equal(changeBack.status, "completed");
  await writeFile(tracked, "before\n");
  const third = await submit("first result", [second.patch.path]);
  assert.notEqual(third.resultId, first.resultId, "idempotence compares only the latest result");
  assert.equal(third.patch, undefined);
  await until(() => results().length === 3, "new empty patch result arrived");
  assert.deepEqual(results()[2].artifacts, []);
  assert.equal(idle().length, 1);

  const storedOwner = (await SessionManager.list(f.cwd, join(f.root, "sessions"))).find((session) => session.id === owner);
  assert(storedOwner);
  const receipts = SessionManager.open(storedOwner.path).getEntries().filter((entry) => entry.type === "custom" && entry.customType === RECEIPT_TYPE);
  assert.deepEqual(receipts.map(({ data }) => data.result.id), [first.resultId, second.resultId, third.resultId]);
});

test("waking and recovering an owner scan durable child history", async (t) => {
  const f = await gatewayFixture(t, { answer(context) {
    if (text(context.messages.at(-1)).includes("# Your assignment\nUnfinished child")) return fauxAssistantMessage("Child progress without a result.");
  } });
  await f.stageArtifacts();
  const create = async (label) => (await f.host.createSession({ target: f.target, label })).session.sessionId;
  const owner = await create("新会话 3");
  const other = await create("Unrelated session");
  const { sessionId: child } = await spawnPersistent(f, owner, "Unfinished child");
  await until(() => ownerMessages(f, owner, child).length === 1 && !f.state(owner).operation, "original owner turn settled");
  await f.host.close();

  const stored = (await SessionManager.list(f.cwd, join(f.root, "sessions"))).find(({ id }) => id === owner);
  const manager = SessionManager.open(stored.path);
  const body = `[派生会话运行失败 / child=${child}]\n${JSON.stringify({ sessionId: child, type: "failed", summary: "Earlier failure" })}`;
  const peer = preparePeerEntry([{ sender: child, label: "Worker", messageId: crypto.randomUUID(), replyTo: "", expectReply: false, body }]);
  manager.appendCustomMessageEntry(peer.customType, peer.content, peer.display, peer.details);
  const cell = { version: 1, sessionId: owner, toolCallId: "past-tool", cellId: "past-cell", kernelId: "past-kernel", startedAt: 10 };
  manager.appendCustomEntry("kernel-cell-open", cell);
  manager.appendCustomEntry("kernel-cell-result", { ...cell, finishedAt: 20, outcome: "aborted", reason: "kernel 重启",
    result: { content: [], details: { outcome: "aborted", reason: "kernel 重启", cause: "reset", affectedCells: [] } } });

  const config = parsePrkConfig({ monitor: { enabled: false }, memory: { review: false }, targetCacheRoot: join(f.root, "target"),
    targetUploadsRoot: join(f.root, "uploads"), session: { workerTools: "direct" } }, {
    instances: [{ id: f.target, label: "Owned fixture", cwd: f.cwd, python: process.env.PI_TEST_PYTHON, local: true }],
  });
  const restarted = await createGatewayHost({ cwd: f.cwd, home: f.root, config }, {
    runtimeDependencies: { cwd: f.cwd, agentDir: join(f.root, "agent"), modelRuntime: f.modelRuntime },
  });
  f.onCleanup(() => restarted.close());
  const state = () => restarted.session(owner).getSnapshot();
  const notices = () => state().messages.filter((message) => text(message).startsWith("[Pending children after recovery]"));
  assert.equal(state().state, "sleeping", "Gateway startup did not wake the owner");
  const snapshot = state();
  assert(snapshot.messages.flatMap(parsePeerEntry).some((message) => message.body === body));
  const delivery = snapshot.kernelCells.find(({ cellId }) => cellId === cell.cellId);
  assert.equal(kernelCellPresentation({ sessionId: owner, toolCallId: cell.toolCallId, delivery }).reason, "kernel 重启");
  assert.equal(notices().length, 0);
  const expected = [{ sessionId: child, sessionName: "Unfinished child", state: "sleeping", reason: "idle_without_result",
    hasResult: false, summary: "Child progress without a result." }];

  assert.deepEqual(await restarted.wakeSession(owner), { sessionId: owner, sleeping: false });
  assert.equal(restarted.session(child).getSnapshot().state, "sleeping", "the sweep does not wake children");
  const wake = await until(() => !state().operation && notices()[0], "wake notice delivered and owner settled");
  assert.equal(wake.customType, "gateway-internal-notification");
  assert.deepEqual(JSON.parse(text(wake).split("\n")[1]), expected);
  const wakeContext = state().messages;
  assert.match(text(wakeContext[wakeContext.findIndex((message) => text(message) === text(wake)) - 1]), /resumed after intentional idle sleep/);

  await restarted.recoverSession(owner, { mode: "new", target: f.target });
  await until(() => notices().length === 2, "explicit recovery notice delivered");
  assert.deepEqual(notices().map((message) => JSON.parse(text(message).split("\n")[1])), [expected, expected]);
  assert.equal(restarted.session(other).getSnapshot().state, "sleeping");
});
