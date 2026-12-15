import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage, getCurrentTools } from "@earendil-works/pi-ai";
import { gatewayFixture, text, tool } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

test("user approves top-level scope increases; the direct parent's model decides for its child", async (t) => {
  const requests = [];
  const f = await gatewayFixture(t, { remote: true, config: { kernel: { memoryMax: "256M", telemetryIntervalMs: 100 },
    session: { workerTools: "direct", askTimeoutMs: 3000 } }, answer(context) {
    const last = context.messages.at(-1);
    const body = text(last);
    const request_id = /^requestId: ([0-9a-f-]{36})$/m.exec(body)?.[1];
    if (last.role === "user" && request_id) {
      requests.push({ request_id, body, tools: getCurrentTools(context.messages) });
      if (body.includes("Reason: 父模型同意")) return tool("kernel_memory_decide", { request_id, approve: true });
      if (body.includes("Reason: 父模型拒绝")) return tool("kernel_memory_decide", { request_id, approve: false });
    }
    return fauxAssistantMessage("同意");
  } });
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
  const ask = (id, max = "512M", reason = "验证内存分配") => call(id, "kernel_memory", { max, reason });
  const prompt = () => until(() => f.state(owner).extensionUi?.prompts.find((p) => p.kind === "ask"), "owner UI memory approval");
  const answer = async (p, index) => {
    assert.equal(p.questions[0].details.reason, "kernel-memory-approval");
    assert.equal(p.questions[0].details.current, "268435456");
    assert.equal(p.questions[0].details.max, "512M");
    assert.equal(p.questions[0].details.justification, "验证内存分配");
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
  const other = await f.create("Unrelated session");
  const mode = await f.request("nativeAction", { sessionId: owner, requestId: crypto.randomUUID(), action: "tool-mode", args: { mode: "code" } });
  assert.equal(mode.status, "completed", JSON.stringify(mode));
  assert.equal(f.state(owner).toolMode, "code");
  const notice = async (reason) => {
    const request = await until(() => requests.find(({ body }) => body.includes(`Reason: ${reason}`)), "parent model receives request");
    assert.match(request.body, /Child session Memory child.*268435456.*512M/);
    assert.match(request.body, /kernel_memory_decide.*ask your parent/);
    assert(request.tools.some(({ name }) => name === "kernel_memory_decide"), "decision tool is declared even in code mode");
    return request.request_id;
  };
  const decide = async (id, request_id, approve = true) => finish(id, await call(id, "kernel_memory_decide", { request_id, approve }));
  const parentIdle = () => until(() => !f.state(owner).operation, "parent idle after peer turn");
  const checkRejected = (result, message) => {
    assert.equal(result.isError, true, text(result));
    assert.match(text(result), message);
  };

  assert.equal(f.state(owner).operation, undefined);
  const denied = await ask(child, "512M", "父模型拒绝");
  await notice("父模型拒绝");
  checkRejected(await finish(child, denied), /approval was not granted/);
  await parentIdle();
  await cell(child, "pass");
  assert.equal(current(child), "268435456");

  const waiting = await ask(child, "512M", "保持挂起");
  const pendingId = await notice("保持挂起");
  await parentIdle();
  assert.equal(text(f.state(owner).messages.at(-1)), "同意", "plain text is not a decision");
  assert.equal(f.state(owner).extensionUi.prompts.length, 0);
  assert.equal(f.state(child).extensionUi.prompts.length, 0);
  assert.equal(f.state(child).operation.operationId, waiting.operationId);
  checkRejected(await decide(other, pendingId), /Only the designated parent/);
  checkRejected(await decide(owner, pendingId, "true"), /approve \(boolean\)/);
  assert.equal(f.state(child).operation.operationId, waiting.operationId);
  await f.request("cancel", { sessionId: child, operationId: waiting.operationId });
  assert.equal((await f.complete(child, waiting)).status, "cancelled");
  checkRejected(await decide(owner, pendingId), /not pending/);
  await cell(child, "pass");
  assert.equal(current(child), "268435456");

  const approved = await ask(child, "512M", "父模型同意");
  const approvedId = await notice("父模型同意");
  assert.equal((await finish(child, approved)).isError, false);
  await parentIdle();
  await until(() => current(child) === "536870912", "idle child telemetry reflects actual raised limit");
  await cell(owner, "pass");
  assert.equal(current(owner), "268435456");
  checkRejected(await decide(owner, approvedId), /not pending/);
});
