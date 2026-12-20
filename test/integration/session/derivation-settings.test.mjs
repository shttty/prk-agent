import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fauxAssistantMessage, getCurrentSystemMessage } from "@earendil-works/pi-ai";
import { parse } from "smol-toml";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

test("/api/derivation reads, validates, saves and applies the global delegation level", async (t) => {
  const f = await gatewayFixture(t, { web: true });
  await f.stageArtifacts();
  const configPath = join(f.root, "config.toml");
  const original = "[session]\ntoolTitle = false\naskTimeoutMs = 4321\n\n[metrics]\nenabled = false\n";
  await writeFile(configPath, original);
  const call = (method, body) => fetch(`${f.url}/api/derivation`, {
    method, headers: { Origin: f.url, "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const level = (sessionId) => until(() => f.state(sessionId).delegation, `delegation of ${sessionId}`);

  const before = await (await call("GET")).json();
  assert.equal(before.delegation, "eager");
  assert.equal(before.defaults.delegation, "eager");
  assert.deepEqual(Object.keys(before.defaults.delegationPolicies), ["gated", "restrained", "eager", "always", "triage"]);
  assert.deepEqual(before.derivation.delegationPolicies, before.defaults.delegationPolicies);
  const earlier = await f.create("Before change");
  assert.equal(await level(earlier), "eager");
  await assert.rejects(f.request("mainSpaceSet", { delegation: "eager" }), { code: "INVALID_REQUEST" });

  const { derivation } = before;
  for (const bad of [{ derivation }, { derivation, delegation: "auto" }, { derivation, delegation: null }, { derivation, delegation: "gated", extra: 1 }, { delegation: "gated" }]) {
    assert.equal((await call("POST", bad)).status, 400, JSON.stringify(bad));
  }
  assert.equal(await readFile(configPath, "utf8"), original, "a rejected request writes nothing");

  const events = [];
  t.after(f.client.onCollectionEvent((event) => { if (event.type === "derivation_settings_changed") events.push(event); }));
  assert.deepEqual((await f.request("subscribeSessions", {})).delegationPolicies, before.defaults.delegationPolicies);
  const roles = { ...derivation.roles, scout: { description: "Research", delegation: "scout" } };
  const scout = { scope: "session", prompt: "Delegate to scouts.", spawns: ["scout"] };
  const saved = await call("POST", { derivation: { ...derivation, maxDepth: 4, roles, delegationPolicies: { scout } }, delegation: "gated" });
  assert.equal(saved.status, 200);
  const body = await saved.json();
  assert.equal(body.delegation, "gated");
  assert.equal(body.defaults.delegation, "eager");
  assert.equal(body.derivation.maxDepth, 4);
  assert.deepEqual(body.derivation.delegationPolicies.scout, scout);
  const changed = await until(() => events[0], "derivation settings event on the subscribed socket");
  assert.deepEqual(changed.details.delegationPolicies, body.derivation.delegationPolicies);
  assert.deepEqual((await f.request("workbench", {})).delegationPolicies, body.derivation.delegationPolicies);
  assert.equal((await (await call("GET")).json()).delegation, "gated");

  const file = parse(await readFile(configPath, "utf8"));
  assert.deepEqual({ ...file.session }, { toolTitle: false, askTimeoutMs: 4321, delegation: "gated" });
  assert.deepEqual({ ...file.metrics }, { enabled: false });
  assert.equal(file.derivation.maxDepth, 4);
  assert.equal(file.derivation.roles.scout.delegation, "scout");
  assert.deepEqual({ ...file.derivation.delegationPolicies.scout }, scout);

  for (const rejected of [
    { derivation, delegation: "triage" },
    { derivation: { roles }, delegation: "gated" },
    { derivation: {}, delegation: "scout" },
    { derivation: { delegationPolicies: { scout } }, delegation: "gated" },
  ]) {
    const invalid = await call("POST", rejected);
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.json()).code, "INVALID_REQUEST");
  }
  assert.equal(events.length, 1, "rejected settings do not broadcast");
  assert.deepEqual(parse(await readFile(configPath, "utf8")), file);

  assert.equal(await level(await f.create("After change")), "gated", "new sessions start at the saved default");
  assert.equal(f.state(earlier).delegation, "eager", "an existing session keeps its own level");
});

test("an unconfigured historical delegation falls back without blocking a sleeping session from waking", async (t) => {
  const prompts = [];
  const f = await gatewayFixture(t, {
    config: { session: { workerTools: "direct", idleTimeoutMs: 800 }, derivation: { delegationPolicies: { short: { scope: "session", prompt: "Custom short policy." } } } },
    answer(context) {
      prompts.push(getCurrentSystemMessage(context.messages)?.sections?.sessions);
      return fauxAssistantMessage("Controlled reply.");
    },
  });
  await f.stageArtifacts();
  const slept = [];
  t.after(f.client.onCollectionEvent((event) => { if (event.type === "session_sleeping") slept.push(event.sessionId); }));
  await f.request("subscribeSessions", {});
  const sessionId = await f.create("Historical policy");
  const waitForSleep = (count) => until(() => slept.filter((id) => id === sessionId).length === count, `completed idle sleep #${count}`);
  await waitForSleep(1);
  const action = (level) => f.request("nativeAction", { sessionId, requestId: crypto.randomUUID(), action: "delegation", args: { level } });
  const wake = () => f.request("wakeSession", { sessionId });
  const turn = async (text) => assert.equal((await f.complete(sessionId, await f.send(sessionId, text))).status, "completed");
  assert.equal((await action("short")).status, "completed", "the sleeping session saves a configured custom ID");
  assert.equal((await f.request("state", { sessionId })).state, "sleeping", "settings do not wake it");
  await wake();
  await turn("Before deletion");
  assert.match(prompts.at(-1), /^Delegation policy: short\. Custom short policy\.$/m);
  await waitForSleep(2);
  await f.request("derivationSet", { delegation: "always", derivation: { delegationPolicies: { short: { scope: "main", prompt: "Main only." } } } });
  await assert.rejects(action("short"), { code: "INVALID_REQUEST" });
  assert.equal((await f.request("state", { sessionId })).delegation, "always");
  await f.request("derivationSet", { delegation: "always", derivation: {} });
  await assert.rejects(action("short"), { code: "INVALID_REQUEST" });
  assert.equal((await f.request("state", { sessionId })).delegation, "always");
  assert.deepEqual(await wake(), { sessionId, sleeping: false });
  assert.equal(f.state(sessionId).delegation, "always");
  await turn("After deletion");
  assert.match(prompts.at(-1), /^Delegation policy: always\./m);
  assert.doesNotMatch(prompts.at(-1), /Custom short policy/);
});

test("small and research inherit global code/direct toolMode unless explicitly overridden", async (t) => {
  const f = await gatewayFixture(t, { config: { session: { workerTools: "code" } } });
  await f.stageArtifacts();
  const owner = await f.create("Owner");
  assert.equal((await f.request("nativeAction", { sessionId: owner, requestId: crypto.randomUUID(), action: "tool-mode", args: { mode: "direct" } })).status, "completed");
  const spawnModes = async (tag) => {
    const tasks = [{ task: `${tag}-small`, label: `${tag}-small`, role: "small" }, { task: `${tag}-research`, label: `${tag}-research`, role: "research" }];
    assert.equal((await f.complete(owner, await f.send(owner, `TOOL ${JSON.stringify({ name: "session_spawn", args: { context: tag, tasks } })}`))).status, "completed");
    const toolResult = f.state(owner).messages.findLast((m) => m.role === "toolResult" && m.toolName === "session_spawn");
    const { children, errors } = JSON.parse(text(toolResult));
    assert.deepEqual(errors, []);
    const modes = [];
    for (const { sessionId } of children) {
      await until(() => f.state(sessionId).toolMode && !f.state(sessionId).operation, `${tag} child idle`);
      modes.push(f.state(sessionId).toolMode);
    }
    return modes;
  };

  assert.deepEqual(await spawnModes("host-code"), ["code", "code"]);
  await f.request("derivationSet", { delegation: "eager", derivation: { defaultToolMode: "direct", roles: { small: {}, research: {} } } });
  assert.deepEqual(await spawnModes("global-direct"), ["direct", "direct"]);
  await f.request("derivationSet", { delegation: "eager", derivation: { defaultToolMode: "direct", roles: { small: { toolMode: "code" }, research: { toolMode: "code" } } } });
  assert.deepEqual(await spawnModes("explicit-code"), ["code", "code"]);
  await f.request("derivationSet", { delegation: "eager", derivation: { defaultToolMode: "code", roles: { small: { toolMode: "direct" }, research: { toolMode: "direct" } } } });
  assert.deepEqual(await spawnModes("explicit-direct"), ["direct", "direct"]);
  await f.request("derivationSet", { delegation: "eager", derivation: { defaultToolMode: "code", roles: { small: {}, research: {} } } });
  assert.deepEqual(await spawnModes("cleared-back-to-code"), ["code", "code"]);
});
