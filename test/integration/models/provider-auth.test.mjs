import assert from "node:assert/strict";
import test from "node:test";
import { gatewayFixture } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";
import { catalogProvider } from "../../fixtures/models/catalog-provider.mjs";

const OAUTH_SECRET_ACCESS = "oauth-access-super-secret-999";
const OAUTH_SECRET_REFRESH = "oauth-refresh-super-secret-888";
const API_KEY_SECRET = "sk-test-super-secret-key-777";

function createControlledProvider({ holdCancel = false } = {}) {
  let discovered = false;
  const baseModel = {
    id: "ctrl-base", name: "Controlled Base", api: "openai-completions", provider: "controlled-auth",
    baseUrl: "http://127.0.0.1:1", reasoning: false, input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 32_000, maxTokens: 4096,
  };
  const dynamicModel = { ...baseModel, id: "ctrl-pro", name: "Controlled Pro" };
  return {
    id: "controlled-auth",
    name: "Controlled Auth Provider",
    auth: {
      oauth: {
        name: "Controlled OAuth",
        loginLabel: "Sign in with Controlled",
        isSubscription: true,
        async login(interaction) {
          interaction.notify({ type: "progress", message: "Starting controlled OAuth..." });
          interaction.notify({
            type: "info",
            message: "Open the link and paste the callback URL.",
            links: [{ url: "https://auth.example.test/authorize?state=st-1", label: "Authorize" }],
          });
          if (holdCancel) {
            await interaction.prompt({ type: "manual_code", message: "Paste callback URL:", placeholder: "http://127.0.0.1/?code=..." });
            throw new Error("Should have been cancelled");
          }
          const pasted = await interaction.prompt({ type: "manual_code", message: "Paste callback URL:", placeholder: "http://127.0.0.1/?code=..." });
          assert.equal(pasted.trim(), "http://127.0.0.1:4321/?state=st-1&code=ok-code");
          interaction.notify({ type: "progress", message: "Exchanging code..." });
          return { type: "oauth", access: OAUTH_SECRET_ACCESS, refresh: OAUTH_SECRET_REFRESH, expires: Date.now() + 3_600_000 };
        },
        async refresh(cred) { return cred; },
        async toAuth(cred) { return { apiKey: cred.access }; },
      },
      apiKey: {
        name: "Controlled API Key",
        async login(interaction) {
          const key = await interaction.prompt({ type: "secret", message: "Enter API key", placeholder: "sk-..." });
          if (!key.trim()) throw new Error("API key is required");
          return { type: "api_key", key: key.trim() };
        },
        async check({ credential }) {
          return credential?.key ? { type: "api_key", source: "Pi auth store" } : undefined;
        },
        async resolve({ credential }) {
          return credential?.key ? { auth: { apiKey: credential.key }, source: "Pi auth store" } : undefined;
        },
      },
    },
    getModels: () => (discovered ? [baseModel, dynamicModel] : [baseModel]),
    async refreshModels(context) {
      if (context.allowNetwork && context.credential) {
        await context.publish({ update: () => { discovered = true; } });
      }
    },
    stream() { throw new Error("Unused in auth test"); },
    streamSimple() { throw new Error("Unused in auth test"); },
  };
}

function api(f) {
  return async (method, path, body) => {
    const response = await fetch(`${f.url}${path}`, {
      method,
      headers: { Origin: f.url, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    for (const secret of [OAUTH_SECRET_ACCESS, OAUTH_SECRET_REFRESH, API_KEY_SECRET]) {
      assert.equal(text.includes(secret), false, `secret leaked in ${method} ${path}`);
    }
    return { status: response.status, json: JSON.parse(text) };
  };
}

test("Web provider-auth runs OAuth manual callback, rejects concurrent login, refreshes catalog, supports API key & logout without leaking secrets", async (t) => {
  const f = await gatewayFixture(t, { web: true });
  f.modelRuntime.registerNativeProvider(createControlledProvider());
  const call = api(f);

  const collectionEvents = [];
  const unsub = f.client.onCollectionEvent((event) => collectionEvents.push(event));
  await f.request("subscribeSessions", {});
  t.after(async () => { unsub(); await f.request("unsubscribeSessions", {}).catch(() => undefined); });

  const initial = await call("GET", "/api/settings/provider-auth");
  assert.equal(initial.status, 200);
  const entry0 = initial.json.providers.find((p) => p.id === "controlled-auth");
  assert(entry0, "controlled provider listed");
  assert.equal(entry0.configured, false);
  assert.equal(entry0.canLogout, false);
  assert.equal(entry0.methods.oauth?.loginLabel, "Sign in with Controlled");
  assert.equal(entry0.methods.apiKey?.name, "Controlled API Key");

  // Start OAuth login
  const started = await call("POST", "/api/settings/provider-auth/login", { providerId: "controlled-auth", type: "oauth" });
  assert.equal(started.status, 200);
  assert.equal(started.json.status, "waiting_input");
  assert.equal(started.json.prompt?.type, "manual_code");
  assert(started.json.events.some((e) => e.type === "info" && e.links?.[0]?.url.includes("auth.example.test")));

  // Concurrent login & logout while active must return 409 CONFLICT
  const dup = await call("POST", "/api/settings/provider-auth/login", { providerId: "controlled-auth", type: "oauth" });
  assert.equal(dup.status, 409);
  assert.equal(dup.json.code, "CONFLICT");
  assert.equal(dup.json.details.activeLoginId, started.json.loginId);
  const badLogout = await call("POST", "/api/settings/provider-auth/logout", { providerId: "controlled-auth" });
  assert.equal(badLogout.status, 409);

  // Submit callback URL and complete OAuth
  const responded = await call("POST", `/api/settings/provider-auth/login/${started.json.loginId}/respond`, {
    promptId: started.json.prompt.promptId,
    value: "http://127.0.0.1:4321/?state=st-1&code=ok-code",
  });
  assert.equal(responded.status, 200);
  const done = await until(async () => {
    const snap = (await call("GET", `/api/settings/provider-auth/login/${started.json.loginId}`)).json;
    return snap.status === "succeeded" ? snap : null;
  }, "OAuth login completes");
  assert.equal(done.prompt, null);

  await until(() => collectionEvents.some((e) => e.type === "model_catalog_changed"), "model_catalog_changed emitted after OAuth");
  const modelsAfterOAuth = (await call("GET", "/api/models")).json.models;
  assert(modelsAfterOAuth.some((m) => m.value === "controlled-auth/ctrl-pro"), "refreshed dynamic model is immediately available");

  const afterOAuth = (await call("GET", "/api/settings/provider-auth")).json.providers.find((p) => p.id === "controlled-auth");
  assert.equal(afterOAuth.configured, true);
  assert.equal(afterOAuth.activeType, "oauth");
  assert.equal(afterOAuth.canLogout, true);

  // Logout removes stored credential and updates catalog
  const beforeLogoutEvents = collectionEvents.filter((e) => e.type === "model_catalog_changed").length;
  const loggedOut = await call("POST", "/api/settings/provider-auth/logout", { providerId: "controlled-auth" });
  assert.equal(loggedOut.status, 200);
  assert.deepEqual(loggedOut.json, { providerId: "controlled-auth", removed: true });
  await until(() => collectionEvents.filter((e) => e.type === "model_catalog_changed").length > beforeLogoutEvents, "model_catalog_changed emitted after logout");
  assert.equal((await call("GET", "/api/models")).json.models.some((m) => m.provider === "controlled-auth"), false);

  // API key login flow
  const keyStart = await call("POST", "/api/settings/provider-auth/login", { providerId: "controlled-auth", type: "api_key" });
  assert.equal(keyStart.status, 200);
  assert.equal(keyStart.json.prompt?.type, "secret");
  await call("POST", `/api/settings/provider-auth/login/${keyStart.json.loginId}/respond`, {
    promptId: keyStart.json.prompt.promptId,
    value: API_KEY_SECRET,
  });
  await until(async () => {
    const snap = (await call("GET", `/api/settings/provider-auth/login/${keyStart.json.loginId}`)).json;
    return snap.status === "succeeded" ? snap : null;
  }, "API key login completes");
  const afterKey = (await call("GET", "/api/settings/provider-auth")).json.providers.find((p) => p.id === "controlled-auth");
  assert.equal(afterKey.configured, true);
  assert.equal(afterKey.activeType, "api_key");
  assert.equal(afterKey.canLogout, true);
});

test("cancelling an in-progress login aborts the flow and releases the provider slot", async (t) => {
  const f = await gatewayFixture(t, { web: true });
  f.modelRuntime.registerNativeProvider(createControlledProvider({ holdCancel: true }));
  const call = api(f);

  const started = await call("POST", "/api/settings/provider-auth/login", { providerId: "controlled-auth", type: "oauth" });
  assert.equal(started.status, 200);
  assert.equal(started.json.status, "waiting_input");

  const cancelled = await call("POST", `/api/settings/provider-auth/login/${started.json.loginId}/cancel`, {});
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.json.status, "cancelled");
  assert.equal(cancelled.json.prompt, null);

  // Can immediately start a new flow for the same provider
  const restarted = await call("POST", "/api/settings/provider-auth/login", { providerId: "controlled-auth", type: "api_key" });
  assert.equal(restarted.status, 200);
  assert.equal(restarted.json.prompt?.type, "secret");
  await call("POST", `/api/settings/provider-auth/login/${restarted.json.loginId}/cancel`, {});
});

test("Gateway startup refreshes provider catalogs in the background and publishes the change", async (t) => {
  const offline = process.env.PI_OFFLINE;
  delete process.env.PI_OFFLINE;
  t.after(() => { if (offline !== undefined) process.env.PI_OFFLINE = offline; });
  let release;
  let rounds = 0;
  const listed = new Promise((resolve) => { release = resolve; });
  const growing = catalogProvider("catalog-growing", async (publish) => { rounds++; await listed; await publish(["catalog-growing-stored", "catalog-growing-new"]); });
  const failing = catalogProvider("catalog-failing", async () => { throw new Error("listing failed"); });
  const f = await gatewayFixture(t, { web: true, providers: [growing, failing] });
  const call = api(f);
  const collectionEvents = [];
  const unsub = f.client.onCollectionEvent((event) => collectionEvents.push(event));
  await f.request("subscribeSessions", {});
  t.after(async () => { unsub(); await f.request("unsubscribeSessions", {}).catch(() => undefined); });

  const modelIds = async () => (await call("GET", "/api/models")).json.models.map((m) => m.value);
  const before = await modelIds();
  assert(before.includes("catalog-growing/catalog-growing-stored"), "stored catalog serves while the refresh is pending");
  assert.equal(before.includes("catalog-growing/catalog-growing-new"), false);

  // The model menu's refresh, sent while the startup refresh is held, joins it instead of starting a round.
  const joined = call("POST", "/api/models/refresh", {});
  await new Promise((resolve) => setTimeout(resolve, 300));
  release();
  const refreshed = (await joined).json;
  assert.equal(rounds, 1, "the menu refresh joins the running refresh");
  assert(refreshed.models.some((m) => m.value === "catalog-growing/catalog-growing-new"));
  assert.match(refreshed.refreshWarnings.join("\n"), /^catalog-failing: /m, "a provider that kept its stored catalog is reported");
  await until(() => collectionEvents.some((e) => e.type === "model_catalog_changed"), "model_catalog_changed after the startup refresh");
  const after = await modelIds();
  assert(after.includes("catalog-growing/catalog-growing-new"), "a provider's new model appears without restarting");
  assert(after.includes("catalog-failing/catalog-failing-stored"), "a failed provider keeps its stored catalog");
  assert.equal((await call("POST", "/api/models/refresh", {})).status, 200);
  assert.equal(rounds, 2, "a later menu refresh runs a new round");
});
