import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { parse } from "smol-toml";
import { gatewayFixture } from "../../fixtures/gateway/assemble-gateway.mjs";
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
  const earlier = await f.create("Before change");
  assert.equal(await level(earlier), "eager");

  const { derivation } = before;
  for (const bad of [{ derivation }, { derivation, delegation: "auto" }, { derivation, delegation: null }, { derivation, delegation: "gated", extra: 1 }, { delegation: "gated" }]) {
    assert.equal((await call("POST", bad)).status, 400, JSON.stringify(bad));
  }
  assert.equal(await readFile(configPath, "utf8"), original, "a rejected request writes nothing");

  const roles = { ...derivation.roles, scout: { description: "Research", delegation: "restrained" } };
  const saved = await call("POST", { derivation: { ...derivation, maxDepth: 4, roles }, delegation: "gated" });
  assert.equal(saved.status, 200);
  const body = await saved.json();
  assert.equal(body.delegation, "gated");
  assert.equal(body.defaults.delegation, "eager");
  assert.equal(body.derivation.maxDepth, 4);
  assert.equal((await (await call("GET")).json()).delegation, "gated");

  const file = parse(await readFile(configPath, "utf8"));
  assert.deepEqual({ ...file.session }, { toolTitle: false, askTimeoutMs: 4321, delegation: "gated" });
  assert.deepEqual({ ...file.metrics }, { enabled: false });
  assert.equal(file.derivation.maxDepth, 4);
  assert.equal(file.derivation.roles.scout.delegation, "restrained");

  assert.equal(await level(await f.create("After change")), "gated", "new sessions start at the saved default");
  assert.equal(f.state(earlier).delegation, "eager", "an existing session keeps its own level");
});
