import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

test("scope increases require the user's explicit answer in the owner's UI and last one generation", async (t) => {
  const f = await gatewayFixture(t, { remote: true, config: { kernel: { memoryMax: "256M", telemetryIntervalMs: 100 },
    session: { workerTools: "direct", askTimeoutMs: 3000 } }, answer: () => fauxAssistantMessage("同意") });
  await f.stageArtifacts();
  const owner = await f.create("Owner");
  const call = (id, name, args) => f.send(id, `TOOL ${JSON.stringify({ name, args })}`);
  const finish = async (id, receipt) => {
    assert.equal((await f.complete(id, receipt)).status, "completed");
    return f.state(id).messages.findLast((m) => m.role === "toolResult");
  };
  const cell = async (id, code, reset = false) => {
    const result = await finish(id, await call(id, "kernel_code", { code, reset }));
    assert.equal(result.isError, false, text(result));
    return text(result);
  };
  const ask = (id, max = "512M") => call(id, "kernel_memory", { max, reason: "验证内存分配" });
  const prompt = () => until(() => f.state(owner).extensionUi?.prompts.find((p) => p.kind === "ask"), "owner UI memory approval");
  const answer = async (p, index) => {
    assert.match(p.questions[0].question, /268435456.*512M.*验证内存分配/);
    const action = await f.request("nativeAction", { sessionId: owner, requestId: crypto.randomUUID(), action: "extension-ui",
      args: { operation: "dialog", id: p.id, answers: [{ id: "memory", selected: [index] }] } });
    assert.equal(action.status, "completed");
  };
  const current = (id) => f.state(id).kernel.memory?.memoryMax;
  await cell(owner, "print('ready')");
  assert.equal(current(owner), "268435456");
  assert.equal((await finish(owner, await ask(owner, "256M"))).isError, true);
  for (const choice of [1, "timeout"]) {
    const receipt = await ask(owner);
    const p = await prompt();
    if (choice !== "timeout") await answer(p, choice);
    const denied = await finish(owner, receipt);
    assert.match(text(denied), /approval was not granted/);
    assert.equal(denied.isError, true);
    await cell(owner, "pass");
    assert.equal(current(owner), "268435456");
  }
  const cancelled = await ask(owner);
  await prompt();
  await f.request("cancel", { sessionId: owner, operationId: cancelled.operationId });
  assert.equal((await f.complete(owner, cancelled)).status, "cancelled");
  await cell(owner, "pass");
  assert.equal(current(owner), "268435456");
  const raised = await ask(owner);
  await answer(await prompt(), 0);
  assert.equal((await finish(owner, raised)).isError, false);
  assert.match(await cell(owner, "payload = bytearray(270 << 20); print(len(payload))"), /283115520/);
  assert.equal(current(owner), "536870912");
  await cell(owner, "assert 'payload' not in globals()", true);
  assert.equal(current(owner), "268435456");

  const spawn = await call(owner, "session_spawn", { context: "Verification", tasks: [{ task: "Wait for instructions", label: "Memory child" }] });
  await finish(owner, spawn);
  const child = (await f.request("workbench")).sessions.find((s) => s.label === "Memory child").sessionId;
  await until(() => !f.state(child).operation, "child idle");
  await cell(child, "pass");
  const receipt = await ask(child);
  const p = await prompt();
  await until(() => !f.state(owner).operation && f.state(owner).messages.some((m) => m.role === "user" && text(m).includes("由用户在此会话界面审批")), "parent completed notice turn");
  assert.equal(f.state(owner).messages.at(-1).role, "assistant");
  assert.equal(text(f.state(owner).messages.at(-1)), "同意");
  assert.equal((await prompt()).id, p.id, "the parent's model response cannot approve the child request");
  assert.equal(f.state(child).extensionUi.prompts.length, 0);
  assert.equal(current(child), "268435456");
  await answer(p, 0);
  assert.equal((await finish(child, receipt)).isError, false);
  await until(() => current(child) === "536870912", "idle child telemetry reflects actual raised limit");
  assert.equal(current(owner), "268435456");
});
