import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { SessionManager } from "@earendil-works/pi-coding-agent";
import { buildReport } from "../../../scripts/session-activity/build-report.mjs";
import { parseSince } from "../../../scripts/session-activity/parse-since.mjs";

const timestamp = "2026-01-01T00:00:00.000Z";

async function fixture(t) {
  const home = await mkdtemp(join(tmpdir(), "prk-session-report-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const directory = join(home, "owned-history");
  await mkdir(directory);
  const putSession = async (id, entries, parentSession) => {
    const file = join(directory, `${id}.jsonl`);
    await writeFile(file, [
      { type: "session", id, version: 3, timestamp, cwd: "/project", ...(parentSession ? { parentSession } : {}) },
      ...entries.map((entry, index) => ({ timestamp, parentId: entries[index - 1]?.id ?? null, ...entry })),
    ].map((value) => JSON.stringify(value)).join("\n") + "\n");
    return file;
  };
  return { home, directory, putSession };
}

const custom = (id, customType, data) => ({ id, type: "custom", customType, data });
const binding = (sessionId, id = "binding") => custom(id, "gateway-session-binding", { sessionId, cwd: "/project", target: "local", version: 4 });
const project = (value, id = "project") => custom(id, "gateway-session-project", { version: 1, project: value });
const derive = (sessionId, lifecycle, id = "derived") => custom(id, "gateway-derived-session", { sessionId, lifecycle });
const message = (id, role, value = {}, entry = {}) => ({ id, type: "message", message: { role, timestamp: Date.parse(timestamp), ...value }, ...entry });
const startTurn = (id) => message(id, "user", { content: "fixture transcript must not be published" });
const call = (id, name, args = {}) => ({ id, type: "toolCall", name, arguments: args });
const assistant = (id, ...content) => message(id, "assistant", { content });
const result = (id, toolCallId, toolName, details = {}) => message(id, "toolResult", { toolCallId, toolName, isError: false, ...details });

test("reports native calls and nested operations with exact locators, without leaking tool payloads", async (t) => {
  const { home, directory, putSession } = await fixture(t);
  await writeFile(join(home, "main-sessions.json"), JSON.stringify(["main-id", "no-history"]));
  const file = await putSession("main-id", [
    binding("main-id"), startTurn("u"),
    assistant("a", call("cell", "kernel_code"), call("b", "bash"), call("pending", "read")),
    result("rc", "cell", "kernel_code", {
      durationMs: 10000,
      nestedCalls: { complete: false, calls: [
        { id: "cell/1", name: "edit", arguments: { path: "src/a", secret: "fixture-value" }, durationMs: 10001, status: "ok" },
        { id: "cell/2", name: "write", arguments: { path: "src/failed" }, status: "error" },
      ] },
    }),
    result("rb", "b", "bash", { durationMs: 14800 }),
    assistant("a2", call("edit", "edit", { path: "/project/src/./a" }), call("write", "write", { path: "src/b" })),
    result("re", "edit", "edit", { durationMs: 1 }), result("rw", "write", "write", { durationMs: 2 }),
    startTurn("next"), assistant("a3", call("only", "write", { path: "src/c" })), result("r3", "only", "write"),
  ]);
  const original = await readFile(file, "utf8");
  const report = await buildReport(home, directory);
  assert.deepEqual(report.groups.main, { sessions: 1, tools: { bash: 1, edit: 2, kernel_code: 1, read: 1, write: 3 } });
  assert.deepEqual(report.unreadMainSessions, ["no-history"]);
  assert.equal(report.main.missingDurationCalls, 3);
  assert.equal(report.main.incompleteNestedResults, 1);
  const [nested, bash] = report.main.longOperations;
  assert.equal(report.main.longOperations.length, 2);
  assert.deepEqual(nested, {
    sessionId: "main-id", sessionFragment: "#sessionId=main-id", file, tool: "edit", toolCallId: "cell/1", parentToolCallId: "cell",
    call: { entryId: "a", line: 4, timestamp }, result: { entryId: "rc", line: 5, timestamp }, durationMs: 10001,
  });
  assert.equal(bash.call.entryId, "a");
  assert.equal(bash.result.entryId, "rb");
  assert.equal(report.main.multiFileRounds.length, 1);
  const [round] = report.main.multiFileRounds;
  assert.deepEqual(round.turn, { entryId: "u", line: 3, timestamp });
  assert.equal(round.fileCount, 2);
  assert.deepEqual(round.writes.map((write) => write.toolCallId), ["cell/1", "edit", "write"]);
  assert.doesNotMatch(JSON.stringify(report), /fixture-value|fixture transcript|src\/a/);
  assert.equal(await readFile(file, "utf8"), original);
});

test("latest project and self-scoped derivation classify managed sessions without counting copied tool calls", async (t) => {
  const { home, directory, putSession } = await fixture(t);
  const team = { id: "project-id", name: "Example" };
  const calls = [assistant("a", call("p", "grep")), result("r", "p", "grep")];
  const parent = await putSession("projected", [binding("projected"), project(team), ...calls]);
  await putSession("detached", [binding("detached"), project(team), derive("detached", "temporary"), custom("det", "gateway-derived-detached", { sessionId: "detached", version: 1 }), project(null, "clear"), assistant("a", call("r", "read"))]);
  await putSession("child-id", [binding("child-id"), project(team), derive("child-id", "persistent"), assistant("a", call("k", "kernel_code"))]);
  await putSession("upgraded", [binding("upgraded"), derive("upgraded", "persistent"), derive("upgraded", "user", "upgrade")]);
  await putSession("fork", [binding("projected", "copied"), project(team), derive("projected", "persistent"), ...calls, binding("fork"), assistant("new", call("f", "find"))], parent);
  await putSession("unmanaged", [assistant("a", call("x", "invisible"))]);
  const report = await buildReport(home, directory);
  assert.deepEqual(report.groups, {
    main: { sessions: 0, tools: {} }, project: { sessions: 2, tools: { find: 1, grep: 1 } },
    unclassified: { sessions: 2, tools: { read: 1 } }, child: { sessions: 1, tools: { kernel_code: 1 } },
  });
});

test("two sibling replies to one user entry do not make a multi-file round", async (t) => {
  const { home, directory, putSession } = await fixture(t);
  await writeFile(join(home, "main-sessions.json"), JSON.stringify(["main-id"]));
  await putSession("main-id", [
    binding("main-id"), startTurn("u"), assistant("a", call("one", "edit", { path: "a" })), result("ra", "one", "edit"),
    { ...assistant("b", call("two", "write", { path: "b" })), parentId: "u" }, result("rb", "two", "write"),
  ]);
  const report = await buildReport(home, directory);
  assert.deepEqual(report.groups.main.tools, { edit: 1, write: 1 });
  assert.deepEqual(report.main.multiFileRounds, []);
});

test("fails with a file and line rather than counting damaged history", async (t) => {
  const { home, directory } = await fixture(t);
  const file = join(directory, "bad.jsonl");
  await writeFile(file, '{"type":"session","id":"broken"}\n{"private-value\n');
  await assert.rejects(buildReport(home, directory), { message: `${file}:2: malformed JSONL` });
});


test("reads real SessionManager output and does not reassign its branched copy's calls", async (t) => {
  const { home, directory } = await fixture(t);
  const source = SessionManager.create(home, directory);
  const id = source.getSessionId();
  source.appendCustomEntry("gateway-session-binding", { version: 4, sessionId: id, target: "local", cwd: home });
  source.appendMessage(startTurn("u").message);
  const assistantEntry = source.appendMessage({ ...assistant("a", { type: "thinking", thinking: "wait" }, call("native", "read")).message, model: "fixture-model" });
  const resultEntry = source.appendMessage(result("r", "native", "read", { durationMs: 10001, content: [] }).message);
  const reply = source.appendMessage(assistant("reply", { type: "text", text: "finished" }).message);
  const clone = SessionManager.open(source.createBranchedSession(reply), directory);
  clone.appendCustomEntry("gateway-session-binding", { version: 4, sessionId: clone.getSessionId(), target: "local", cwd: home });
  clone.appendMessage(assistant("new", call("clone-find", "find")).message);
  await writeFile(join(home, "main-sessions.json"), JSON.stringify([id]));
  const report = await buildReport(home, directory);
  assert.deepEqual(report.groups.main, { sessions: 1, tools: { read: 1 } });
  assert.deepEqual(report.groups.unclassified, { sessions: 1, tools: { find: 1 } });
  assert.equal(report.main.longOperations.length, 1);
  assert.equal(report.main.longOperations[0].call.entryId, assistantEntry);
  assert.equal(report.main.longOperations[0].result.entryId, resultEntry);
  assert.deepEqual(report.ergonomics.byModel["fixture-model"].cognitiveTax.thinkingBeforeToolCall.read, { calls: 1, characters: 4, averageCharacters: 4 });
});

test("parses positive durations and ISO dates independently of local time", () => {
  const now = Date.parse("2026-01-09T00:00:00Z");
  assert.equal(parseSince("7d", now), Date.parse("2026-01-02T00:00:00Z"));
  assert.equal(parseSince("24h", now), Date.parse("2026-01-08T00:00:00Z"));
  assert.equal(parseSince("30m", now), Date.parse("2026-01-08T23:30:00Z"));
  assert.equal(parseSince("2026-01-09T08:00:00+08:00"), now);
  assert.equal(parseSince("2026-01-09"), now);
  for (const value of ["", "0h", "-3m", "5w", "999999999999d", "yesterday", "2026-02-30", "2026-01-09T00:00:00", "2026-01-09T00:00:00+bad"]) {
    assert.throws(() => parseSince(value), /Invalid --since/);
  }
});

test("the inclusive since window follows the issuing assistant entry, not the result or conversation date", async (t) => {
  const { home, directory, putSession } = await fixture(t);
  await writeFile(join(home, "main-sessions.json"), JSON.stringify(["main-id", "idle-id"]));
  const boundary = "2026-01-02T00:00:00.000Z";
  await putSession("main-id", [
    binding("main-id"), startTurn("u"), assistant("old", call("q", "kernel_code", { code: "gateway.search('old')" })),
    { ...result("rq", "q", "kernel_code", { durationMs: 20000, content: [{ type: "text", text: 'No callable Gateway tool named "old"' }] }), timestamp: boundary },
    { ...assistant("new", call("k", "kernel_code", { code: "gateway.search('now')" })), timestamp: boundary },
    { ...result("rk", "k", "kernel_code", { durationMs: 12000, nestedCalls: { complete: true, calls: [{ id: "k/1", name: "read", status: "ok" }] } }), timestamp: "2026-01-02T00:00:02.000Z" },
  ]);
  await putSession("idle-id", [binding("idle-id")]);
  const full = await buildReport(home, directory);
  assert.equal(full.window, undefined);
  assert.equal(full.main.longOperations.length, 2);
  assert.equal(full.ergonomics.totals.discovery.consecutiveSearchStreaks, 1);
  const report = await buildReport(home, directory, parseSince(boundary));
  assert.deepEqual(report.window, { since: boundary });
  assert.deepEqual(report.unreadMainSessions, []);
  assert.deepEqual(report.groups.main, { sessions: 2, tools: { kernel_code: 1, read: 1 } });
  assert.deepEqual(report.main.longOperations.map((op) => op.toolCallId), ["k"]);
  assert.deepEqual(report.ergonomics.totals.discovery, { noCallableToolErrors: 0, gatewaySearchCalls: 1, consecutiveSearchStreaks: 0 });
});
