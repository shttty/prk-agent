import assert from "node:assert/strict";
import test from "node:test";
import { collectErgonomics } from "../../../scripts/session-activity/ergonomics/collect-ergonomics.mjs";
import { observeTools } from "../../../scripts/session-activity/observe-tools.mjs";

const text = (text) => ({ type: "text", text });
const thought = (thinking) => ({ type: "thinking", thinking });
const call = (id, name, args = {}) => ({ id, type: "toolCall", name, arguments: args });
const nested = (name, path, status = "ok", error) => ({ name, status, ...(path && { arguments: { path } }), error });

function trace() {
  const observer = observeTools("fixture.jsonl", "fixture", false);
  let parentId = null, line = 0;
  function send(message, parent = parentId) {
    const id = String(++line);
    observer.note({ id, parentId: parent, timestamp: "2026-01-03T00:00:00Z", type: "message", message }, line, true, true, "/project");
    return parentId = id;
  }
  function reply(model, ...content) { return send({ role: "assistant", model, content }); }
  function result(toolCallId, toolName, details = {}) { return send({ role: "toolResult", toolCallId, toolName, isError: false, ...details }); }
  function cell(id, code, calls = [], details = {}, model = "a") {
    reply(model, call(id, "kernel_code", { code }));
    return result(id, "kernel_code", { nestedCalls: { complete: true, calls }, ...details });
  }
  function report() {
    const aggregate = collectErgonomics();
    aggregate.merge(observer.results().ergonomics);
    return aggregate.report();
  }
  return { send, reply, result, cell, report };
}

test("kernel Python code reports bypass patterns and print wrappers but ignores quoted examples and comments", () => {
  const t = trace();
  const code = String.raw`# fake = write('not executed'); print(bash('rg fake'))
example = "def put(): open('quoted'); gateway.search('quoted')"
notes = """read('quoted'); bash('cat quoted')"""
def put(p, data):
    return Path(p).write_text(data)
def export(p):
    with open(p) as f:
        return f.read()
payload = pathlib.Path('fixture').read_text()
print(bash('cat fixture && head fixture'))
print(read('fixture'))
print(grep('term'))
print(edit('fixture', []))
print(__prk__.write('fixture', payload))
print(glob('*.mjs')); ls('.')
bash(command="sed -n '1p' fixture")
bash(f"{tool_bin('rg')} term fixture")
bash('tail fixture')
bash("python - <<'PY'\npass\nPY")
bash('git status')
bash('echo "head is not a command here"')`;
  t.cell("patterns", code);
  const { totals } = t.report();
  assert.deepEqual(totals.workarounds, {
    properCalls: 6, bypassEvents: 10,
    bypasses: { customFileHelpers: 2, pathTextMethods: 2, directOpen: 1, shellFileCommands: 5 }, bypassRatio: 10 / 16,
  });
  assert.equal(totals.redundancy.printWrappedCalls, 5);
  assert.equal(totals.discovery.gatewaySearchCalls, 0);
});

test("links consecutive errors by tool or normalized file, records all three kinds and breaks on success, models and sibling branches", () => {
  const t = trace();
  t.cell("x", "edit('a', [])", [nested("edit", "a", "error", "HashlineError: invalid anchor")], { isError: true });
  t.cell("y", "write('a', 'data')", [nested("write", "/project/./a", "error", "Validation failed for tool \"write\":")]);
  t.cell("z", "write('b', 'data')", [nested("write", "b", "error", "permission denied")]);
  t.cell("success", "write('b', 'data')", [nested("write", "b")]);
  const fork = t.send({ role: "user" });
  t.reply("a", call("direct", "edit", { path: "b" }));
  t.result("direct", "edit", { isError: true, content: [text("Anchor hash does not match")] });
  t.reply("a", call("direct2", "edit", { path: "c" }));
  t.result("direct2", "edit", { isError: true, content: [text("Invalid arguments for tool \"edit\": malformed JSON")] });
  t.send({ role: "assistant", model: "a", content: [call("sib", "edit", { path: "b" })] }, fork);
  t.result("sib", "edit", { isError: true });
  t.reply("b", call("next-model", "edit", { path: "b" }));
  t.result("next-model", "edit", { isError: true });
  const { totals, byModel } = t.report();
  assert.deepEqual(totals.errorRetries, { streaks: 2, failedAttemptsByKind: { hashline: 2, validation: 2, other: 1 } });
  assert.deepEqual(byModel.a.errorRetries, totals.errorRetries);
  assert.equal(byModel.b.errorRetries.streaks, 0);
});

test("uses exact emitted notices and counts search streaks within and across cells", () => {
  const t = trace();
  const single = "[PRK] `glob` was overwritten or deleted; the preinstalled function is still `__prk__.glob(...)`.";
  const plural = "[PRK] `grep`, `ls` were overwritten or deleted; the preinstalled functions are still `__prk__.<name>(...)`.";
  t.cell("one", "gateway.search('foo')", [], { content: [text(single)], details: { rawOutput: `${single}\nRuntimeError: No callable Gateway tool named "fixture"` } });
  t.cell("two", "gateway.search('other'); gateway.search('third')", [], { content: [text(plural)] });
  t.cell("three", "gateway.search('before'); gateway.describe(); gateway.search('after'); gateway.search('once more')", [], { content: [text('No callable Gateway tool named "fixture"; call gateway.search(query)')] });
  t.reply("a", call("outer-tool", "ls"));
  t.cell("four", "gateway.search('isolated by ls')");
  t.cell("five", "gateway.search('different model')", [], {}, "b");
  const { totals, byModel } = t.report();
  assert.deepEqual(totals.redundancy, { printWrappedCalls: 0, shadowedHelperWarnings: 2 });
  assert.deepEqual(byModel.a.discovery, { noCallableToolErrors: 2, gatewaySearchCalls: 7, consecutiveSearchStreaks: 2 });
  assert.deepEqual(byModel.b.discovery, { noCallableToolErrors: 0, gatewaySearchCalls: 1, consecutiveSearchStreaks: 0 });
});

test("thinking samples are ordered within the issuing assistant message and totals are weighted across models", () => {
  const t = trace();
  t.reply("a", thought("雪✨😀"), call("first", "read"), { ...thought("hidden"), redacted: true }, thought("123"), call("second", "read"), call("write", "write"), thought("too late"));
  t.reply("b", call("zero", "read"));
  t.reply("b", thought("X"), call("separate", "ls"));
  const { totals, byModel } = t.report();
  assert.deepEqual(byModel.a.cognitiveTax.thinkingBeforeToolCall, {
    read: { calls: 2, characters: 9, averageCharacters: 4.5 }, write: { calls: 1, characters: 6, averageCharacters: 6 },
  });
  assert.deepEqual(byModel.b.cognitiveTax.thinkingBeforeToolCall.read, { calls: 1, characters: 0, averageCharacters: 0 });
  assert.deepEqual(totals.cognitiveTax.thinkingBeforeToolCall.read, { calls: 3, characters: 9, averageCharacters: 3 });
  assert.doesNotMatch(JSON.stringify(totals), /雪|hidden|too late/);
});

test("round-trips use one recorded cell per edited file and keep rounds, branch paths and models separate", () => {
  const t = trace();
  const firstRound = t.send({ role: "user" });
  t.cell("read", "read('a')", [nested("read", "a"), nested("read", "/project/a"), nested("read", "read-only")]);
  t.cell("rejected", "edit('a', [])", [], { isError: true, content: [text("ValueError: edit requires a nonempty list of operations")],
    details: { traces: [{ event: "prk.tool", operation: "write", args: ["'a'"] }] } });
  t.cell("edit", "edit('a', [])", [nested("edit", "a", "error"), nested("edit", "a")]);
  t.cell("verify", "grep('p', path='a')", [nested("grep", "/project/a")]);
  t.send({ role: "assistant", model: "a", content: [call("sibling", "kernel_code", { code: "write('a', 'x')" })] }, firstRound);
  t.result("sibling", "kernel_code", { nestedCalls: { complete: true, calls: [nested("write", "a")] } });
  t.send({ role: "user" });
  t.cell("next-read", "read('a')", [nested("read", "a")]);
  t.cell("next-edit", "write('a', 'x')", [nested("write", "a"), nested("write", "unknown", "error")], {}, "b");
  t.reply("a", call("direct", "write", { path: "not-a-cell" }));
  t.result("direct", "write");
  const { totals, byModel } = t.report();
  assert.deepEqual(byModel.a.cognitiveTax.kernelRoundTripsPerEditedFile, { fileSamples: 2, roundTrips: 5, average: 2.5 });
  assert.deepEqual(byModel.b.cognitiveTax.kernelRoundTripsPerEditedFile, { fileSamples: 1, roundTrips: 1, average: 1 });
  assert.deepEqual(totals.cognitiveTax.kernelRoundTripsPerEditedFile, { fileSamples: 3, roundTrips: 6, average: 2 });
  assert.doesNotMatch(JSON.stringify(totals), /read-only|\/project|not-a-cell/);
  assert.deepEqual(byModel.a.errorRetries, { streaks: 1, failedAttemptsByKind: { hashline: 0, validation: 1, other: 1 } });
});
