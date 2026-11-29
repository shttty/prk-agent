import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

test("a cwd change rebuilds an idle session while keeping its native history and settings", async (t) => {
  const release = Promise.withResolvers();
  t.after(() => release.resolve());
  let held = false;
  let continued;
  const f = await gatewayFixture(t, { config: { session: { workerTools: "direct", capabilities: { "lazy:group:tools:package:<inline:terminals>": false } } }, async answer(context) {
    const prompt = text(context.messages.at(-1));
    if (prompt === "Hold this turn") {
      held = true;
      await release.promise;
    }
    if (prompt === "Continue in the new directory") continued = context.messages.map(text);
    return fauxAssistantMessage("Controlled reply.");
  } });
  await f.stageArtifacts();
  const id = await f.create();
  const cwd = join(f.root, "next");
  await mkdir(cwd);
  await writeFile(join(f.cwd, "original.txt"), "Original directory only");
  assert.equal((await f.send(id, "/model verification/faux-alt")).status, "completed");
  const action = (action, args) => f.request("nativeAction", { sessionId: id, requestId: crypto.randomUUID(), action, args });
  assert.equal((await action("thinking", { level: "low" })).status, "completed");
  const cell = async (code) => {
    const receipt = await f.send(id, `TOOL ${JSON.stringify({ name: "kernel_code", args: { code } })}`);
    assert.equal((await f.complete(id, receipt)).status, "completed");
    return text(f.state(id).messages.findLast((message) => message.role === "toolResult"));
  };
  const recover = () => f.request("recoverSession", { sessionId: id, mode: "new", target: f.target, cwd });
  assert((await cell("import os\nOLD_VARIABLE = 42\nprint(os.getcwd())")).includes(f.cwd));
  const terminal = await f.send(id, `TOOL ${JSON.stringify({ name: "terminal_textsend", args: { text: "" } })}`);
  assert.equal((await f.complete(id, terminal)).status, "completed");
  assert(f.state(id).terminals.some((entry) => entry.name === "main"));
  const receipt = await f.send(id, "Hold this turn");
  try {
    await until(() => held, "running turn entered the provider");
    await assert.rejects(recover, { code: "BUSY" });
  } finally { release.resolve(); }
  assert.equal((await f.complete(id, receipt)).status, "completed");
  const before = f.state(id);
  const oldPage = await f.request("historyPage", { sessionId: id, through: before.historyThrough });
  const { session, snapshot } = await recover();
  assert.equal(session.sessionId, id);
  assert.equal(session.target, f.target);
  assert.equal(session.cwd, cwd);
  assert.equal(session.recovery.status, "new");
  assert.deepEqual(f.state(id).terminals, [], "model terminals were closed");
  assert.notEqual(snapshot.streamId, before.streamId);
  assert.equal(snapshot.model, before.model);
  assert.equal(snapshot.thinkingLevel, "low");
  const newPage = await f.request("historyPage", { sessionId: id, through: snapshot.historyThrough });
  assert.deepEqual(newPage.messageEntryIds.slice(0, oldPage.messageEntryIds.length), oldPage.messageEntryIds);
  const notice = newPage.messages.find((message) => message.customType === "gateway-session-recovery");
  assert(notice, "cwd notice is part of durable SDK history");
  assert(text(notice).includes(`working directory: ${f.cwd} -> ${cwd}`));
  assert(text(notice).includes("previous Python variables are gone"));
  assert.equal((await f.complete(id, await f.send(id, "Continue in the new directory"))).status, "completed");
  assert(continued.some((message) => message.includes(`working directory: ${f.cwd} -> ${cwd}`)));
  const output = await cell("import os\nprint(os.getcwd())\nprint('OLD_VARIABLE' in globals(), os.path.exists('original.txt'), os.path.exists('../cwd/original.txt'))");
  assert(output.includes(cwd));
  assert.match(output, /^False False True$/m);
});
