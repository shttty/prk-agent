import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { SettingsManager } from "@earendil-works/pi-coding-agent";
import { fauxProvider } from "@earendil-works/pi-ai";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

const alternate = "verification/faux-alt";
const normal = "verification/faux";

function selection({ model, thinkingLevel }) {
  return { model, thinkingLevel };
}

async function select(f, sessionId, action, args) {
  const response = await fetch(`${f.url}/api/sessions/${sessionId}/native`, {
    method: "POST", headers: { Origin: f.url, "Content-Type": "application/json" },
    body: JSON.stringify({ requestId: crypto.randomUUID(), action, args }),
  });
  assert.equal(response.status, 200, await response.clone().text());
  const result = await response.json();
  assert.equal(result.status, "completed", JSON.stringify(result));
  return result.data;
}

test("manual selections become the next session's defaults; role choices stay in the child", async (t) => {
  const f = await gatewayFixture(t, {
    web: true,
    settings: { defaultModel: "faux-alt", defaultThinkingLevel: "high" },
    config: { derivation: { roles: { small: { model: alternate, thinkingLevel: "high" } } } },
  });
  await f.stageArtifacts();
  const id = await f.create();
  assert.deepEqual(selection(f.state(id)), { model: alternate, thinkingLevel: "high" });
  const initial = await f.request("modelCatalog", {});
  assert.equal(initial.defaultModel, alternate);
  assert.equal(initial.defaultThinkingLevel, "high");

  assert.equal((await select(f, id, "model", { model: normal })).model, normal);
  assert.equal((await select(f, id, "thinking", { level: "low" })).thinkingLevel, "low");
  const path = join(f.root, "agent", "settings.json");
  const beforeSpawn = await readFile(path, "utf8");
  const speed = await f.request("nativeAction", { sessionId: id, requestId: crypto.randomUUID(), action: "speed", args: { model: normal, level: "fast" } });
  assert.equal(speed.status, "failed", "a non-Responses model cannot opt into a paid tier");
  const { defaultProvider, defaultModel, defaultThinkingLevel, compaction } = JSON.parse(beforeSpawn);
  assert.deepEqual({ defaultProvider, defaultModel, defaultThinkingLevel }, { defaultProvider: "verification", defaultModel: "faux", defaultThinkingLevel: "low" });
  assert.equal(compaction.enabled, false);
  const catalog = await f.request("modelCatalog", {});
  assert.equal(catalog.defaultModel, normal);
  assert.equal(catalog.defaultThinkingLevel, "low");

  const args = { context: "Keep this selection local", tasks: [{ label: "Child", task: "Reply", role: "small" }] };
  const receipt = await f.send(id, `TOOL ${JSON.stringify({ name: "session_spawn", args })}`);
  assert.equal((await f.complete(id, receipt)).status, "completed");
  const spawn = f.state(id).messages.find(({ toolName }) => toolName === "session_spawn");
  assert.equal(spawn.isError, false, text(spawn));
  const { children: [{ sessionId: child }] } = JSON.parse(text(spawn));
  assert.deepEqual(selection(f.state(child)), { model: alternate, thinkingLevel: "high" });
  assert.equal(await readFile(path, "utf8"), beforeSpawn);
  assert.deepEqual(selection(f.state(await f.create())), { model: normal, thinkingLevel: "low" });
});

test("missing and unavailable settings let Pi choose an authenticated model without writing defaults", async (t) => {
  const f = await gatewayFixture(t, { settings: { defaultProvider: undefined, defaultModel: undefined, defaultThinkingLevel: undefined } });
  await f.stageArtifacts();
  const path = join(f.root, "agent", "settings.json");
  const logs = [];
  t.mock.method(console, "warn", (...args) => logs.push(args.join(" ")));
  const catalog = await f.request("modelCatalog", {});
  assert.equal(catalog.defaultModel, undefined);
  assert.equal(catalog.defaultThinkingLevel, undefined);
  const noDefaults = await readFile(path, "utf8");
  const fresh = f.state(await f.create());
  assert(catalog.models.some(({ value, thinkingLevels }) => value === fresh.model && thinkingLevels.includes(fresh.thinkingLevel)));
  assert.equal(await readFile(path, "utf8"), noDefaults);
  assert(logs.some((line) => line.startsWith("[20") && line.includes(`No default model is saved; Pi selected ${fresh.model}.`)));

  const settings = SettingsManager.create(f.root, join(f.root, "agent"), { projectTrusted: false });
  settings.setDefaultModelAndProvider("verification", "removed");
  await settings.flush();
  assert.deepEqual(settings.drainErrors(), []);
  const invalidDefaults = await readFile(path, "utf8");
  const fallback = f.state(await f.create());
  assert.deepEqual(selection(fallback), selection(fresh));
  assert.equal(await readFile(path, "utf8"), invalidDefaults);
  assert(logs.some((line) => line.startsWith("[20") && line.includes(`Default model verification/removed is unavailable; Pi selected ${fallback.model}.`)));
});

test("an unavailable saved session model falls back once, before later reloads", async (t) => {
  const f = await gatewayFixture(t, { config: { session: { idleTimeoutMs: 1_000, idleCheckIntervalMs: 100 } } });
  await f.stageArtifacts();
  const retired = fauxProvider({ provider: "retiring", models: [{ id: "retired", reasoning: true }] });
  f.modelRuntime.registerNativeProvider(retired.provider);
  const settings = SettingsManager.create(f.root, join(f.root, "agent"), { projectTrusted: false });
  settings.setDefaultModelAndProvider("retiring", "retired");
  await settings.flush();
  const id = await f.create();
  assert.equal(f.state(id).model, "retiring/retired");
  await until(async () => (await f.request("state", { sessionId: id })).state === "sleeping", "session sleep before model removal");
  f.modelRuntime.unregisterProvider("retiring");
  settings.setDefaultModelAndProvider("verification", "faux");
  await settings.flush();
  assert.deepEqual(settings.drainErrors(), []);

  await f.request("wakeSession", { sessionId: id });
  const resumed = f.state(id);
  assert.equal(resumed.model, normal);
  assert.equal(resumed.modelFallback?.previousModel, "retiring/retired");
  assert.equal(resumed.modelFallback?.model, normal);
  const dismissed = await f.request("nativeAction", { sessionId: id, requestId: crypto.randomUUID(), action: "acknowledge-model-fallback", args: {} });
  assert.equal(dismissed.status, "completed");
  await f.request("reload", { sessionId: id });
  assert.equal(f.state(id).model, normal);
  assert.equal(f.state(id).modelFallback, undefined);
});
