import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { join } from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

const exec = promisify(execFile);
const metadata = { source: "fixture-alerts", event: "threshold" };

test("attach triggers a custom SDK turn; socket follow-ups and explicit root wake preserve the route", async (t) => {
  const seen = [];
  const first = "/not-a-command";
  const next = "Busy hook follow-up";
  const afterWake = "Hook after intentional sleep";
  const f = await gatewayFixture(t, {
    config: { session: { workerTools: "direct", idleTimeoutMs: 1200 } },
    rate: 60,
    answer(context) {
      const prompt = text(context.messages.at(-1));
      seen.push(prompt);
      return fauxAssistantMessage(prompt === first ? "first reply ".repeat(45) : `Received ${prompt}`);
    },
  });
  await f.stageArtifacts();
  const id = await f.create();
  const { state, streamId } = await f.request("state", { sessionId: id });
  assert.equal(state, "idle");
  await assert.rejects(f.request("trigger", { ...metadata, root: true, wake: true, message: "must not run" }), { code: "NOT_FOUND", message: /No root/ });

  const attach = async (message, ...routing) => {
    const { stdout } = await exec(process.execPath, ["src/main.ts", "attach", "--home", f.root,
      "--socket", join(f.root, "g.sock"), "trigger", ...routing,
      "--source", metadata.source, "--event", metadata.event, "--message", message]);
    return JSON.parse(stdout);
  };
  const events = [];
  f.client.onEvent((event, source) => { if (source === id) events.push(event); });
  await f.request("subscribe", { sessionId: id });
  const initial = await attach(first, "--session", id);
  assert.equal(initial.accepted, true, JSON.stringify(initial));
  assert.equal(initial.sessionId, id);
  await until(() => seen.length === 1, "first hook reached the controlled provider");
  await f.request("setSessionRoot", { sessionId: id });
  const followUp = await f.request("trigger", { ...metadata, root: true, message: next });
  assert.equal(followUp.accepted, true, JSON.stringify(followUp));
  assert.equal(followUp.operationId, initial.operationId);
  assert.notEqual(followUp.requestId, initial.requestId);
  assert.equal((await f.complete(id, initial)).status, "completed");
  assert.deepEqual(seen, [first, next]);
  const notification = (message) => ({ role: "custom", customType: "gateway-internal-notification", display: false, details: metadata, content: message });
  const hookMessages = () => f.state(id).messages
    .filter((message) => message.role === "custom" && message.details?.source === metadata.source)
    .map(({ timestamp: _, ...message }) => message);
  assert.deepEqual(hookMessages(), [notification(first), notification(next)]);
  assert.equal(f.state(id).messages.filter((message) => message.role === "user").length, 0);

  const sleeping = await until(async () => {
    const snapshot = await f.request("state", { sessionId: id });
    return snapshot.state === "sleeping" && snapshot;
  }, "root slept after the hook operation");
  assert.notEqual(sleeping.streamId, streamId);
  await assert.rejects(f.request("trigger", { ...metadata, root: true, message: "must not wake" }),
    { code: "UNAVAILABLE", details: { submitted: false, stage: "wake" }, message: /Session is sleeping/ });
  assert.equal((await f.request("state", { sessionId: id })).streamId, sleeping.streamId);
  assert.deepEqual(seen, [first, next]);

  const awake = await attach(afterWake, "--root", "--wake");
  assert.equal(awake.sessionId, id);
  assert.equal((await f.complete(id, awake)).status, "completed");
  assert.deepEqual(seen, [first, next, afterWake]);
  assert.deepEqual(hookMessages(), [notification(first), notification(next), notification(afterWake)]);
  const reply = events.find(({ details }) => details?.sdkType === "message_end" && details.message?.role === "assistant"
    && text(details.message) === `Received ${afterWake}`);
  assert.ok(reply, "the post-wake assistant reply is published on the subscribed session");
  assert.notEqual(reply.streamId, sleeping.streamId);
});
