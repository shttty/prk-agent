import assert from "node:assert/strict";
import test from "node:test";
import { settingsCommandSection } from "../../../web/chat/composer/commands/settings-command-section.ts";
import { webCommands } from "../../../web/chat/composer/commands/web-commands.ts";
import { commandCandidates } from "../../../web/chat/composer/commands/command-candidates.ts";
import { sendDraft } from "../../../web/chat/composer/send-draft.ts";
import { selectCandidate } from "../../../web/chat/composer/select-command.ts";
import { initialState } from "../../../web/workbench/store/initial-state.ts";
import { handleCollectionEvent } from "../../../web/workbench/store/workbench-snapshot/handle-collection-event.ts";
import { providerAuthStatus } from "../../../web/settings/provider-auth/provider-auth-status.ts";
import { filterProviders } from "../../../web/settings/provider-auth/filter-providers.ts";
import { activeLoginId } from "../../../web/settings/provider-auth/active-login-id.ts";
import { RequestError } from "../../../web/workbench/store/requests/request-error.ts";

globalThis.location = new URL("http://local.invalid/");

test("/login and /logout open 账号登录 and nothing else is a settings shortcut", () => {
  for (const draft of ["/login", "  /login  ", "/logout", "/login anthropic"]) assert.equal(settingsCommandSection(draft), "provider-auth", draft);
  for (const draft of ["/log", "/loginx", "please /login", "/compact", "", "/"]) assert.equal(settingsCommandSection(draft), null, draft);
});

test("the / menu lists /login and /logout with Chinese help in place of the catalog's disabled builtins", () => {
  const catalog = [
    { name: "compact", source: "builtin" },
    { name: "login", source: "builtin", description: "Credential changes require the dedicated authorized auth flow.", availability: { enabled: false } },
    { name: "logout", source: "builtin", availability: { enabled: false } },
  ];
  const listed = webCommands(catalog);
  assert.deepEqual(listed.map((command) => command.name), ["compact", "login", "logout"]);
  const login = listed.find((command) => command.name === "login");
  assert.equal(login.source, "web");
  assert.match(login.summary, /账号登录/);
  assert.equal(login.availability, undefined);
  assert.deepEqual(webCommands([]).map((command) => command.name), ["login", "logout"], "listed even before a session catalog loads");
  assert.deepEqual(commandCandidates(listed, "/log").map((command) => command.name), ["login", "logout"]);
});

function draftContext(overrides) {
  const calls = [];
  const record = (name) => (...args) => { calls.push([name, ...args]); };
  const actions = { sendMessage: record("sendMessage"), wakeSession: record("wakeSession"), executeNativeAction: record("executeNativeAction") };
  return {
    calls,
    context: {
      composerText: "/login", composingRef: { current: false }, selectedSessionId: "s1", submitting: false, uiLoading: false, compacting: false,
      onSend: record("onSend"), actions, plainMode: false, attachments: [], attachedReferences: [],
      setPlainMode: record("setPlainMode"), setHistoryCursor: record("setHistoryCursor"), setComposerText: record("setComposerText"), onOpenSettings: record("onOpenSettings"),
      ...overrides,
    },
  };
}

test("submitting /login in a sleeping, loading or compacting session opens settings without sending or waking", () => {
  for (const state of [{}, { uiLoading: true }, { compacting: true }, { submitting: true }, { composerText: " /logout " }]) {
    const { calls, context } = draftContext(state);
    sendDraft(context, "steer");
    assert.deepEqual(calls, [["setComposerText", ""], ["setHistoryCursor", null], ["onOpenSettings", "provider-auth"]], JSON.stringify(state));
  }
});

test("picking /login from the menu opens settings at once; other commands are filled in for their arguments", () => {
  const calls = [];
  const record = (name) => (...args) => { calls.push([name, ...args]); };
  const context = { setComposerText: record("setComposerText"), setCandidateIndex: record("setCandidateIndex"), setPopupDismissed: record("setPopupDismissed"), onOpenSettings: record("onOpenSettings") };
  const [compact, login] = webCommands([{ name: "compact", source: "builtin" }]);
  selectCandidate(context, login);
  assert.deepEqual(calls.filter(([name]) => name !== "setCandidateIndex" && name !== "setPopupDismissed"), [["setComposerText", ""], ["onOpenSettings", "provider-auth"]]);
  calls.length = 0;
  selectCandidate(context, { ...compact, prefix: "/" });
  assert.deepEqual(calls.filter(([name]) => name === "setComposerText" || name === "onOpenSettings"), [["setComposerText", "/compact "]]);
  calls.length = 0;
  selectCandidate(context, { name: "login", source: "skill", prefix: "/", summary: "", help: null });
  assert.deepEqual(calls.filter(([name]) => name === "onOpenSettings"), [], "only the Web's own entry is a shortcut");
});

test("plain mode and ordinary drafts still go to the session", () => {
  const plain = draftContext({ plainMode: true });
  sendDraft(plain.context, "followUp");
  assert.deepEqual(plain.calls.map(([name]) => name), ["onSend", "sendMessage", "setPlainMode", "setHistoryCursor"]);
  assert.deepEqual(plain.calls[1].slice(1, 3), ["/login", { queue: "followUp", mode: "plain", attachments: [], references: [] }]);
  const compacting = draftContext({ composerText: "hello", compacting: true });
  sendDraft(compacting.context, "steer");
  assert.deepEqual(compacting.calls, [], "compaction still holds ordinary messages");
});

test("model_catalog_changed reloads the model catalog and the selected session's command catalog", async (t) => {
  const urls = [];
  t.mock.method(globalThis, "fetch", (request) => { urls.push(new URL(request.url).pathname); return Promise.resolve(Response.json(request.url.endsWith("/models") ? { models: [{ value: "p/m" }] } : { commands: [] })); });
  const source = new EventTarget();
  const ctx = { state: { ...initialState(), selectedSessionId: "s 1" }, listeners: new Set(), workbenchSource: source, apiRoot: "/api", selectionToken: 0 };
  handleCollectionEvent(ctx, source, new MessageEvent("collection", { data: JSON.stringify({ type: "model_catalog_changed", timestamp: 1, details: {} }) }));
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.deepEqual(urls.sort(), ["/api/models", "/api/sessions/s%201/native"]);
  assert.deepEqual(ctx.state.modelCatalog.value, { models: [{ value: "p/m" }] });

  urls.length = 0;
  const idle = { ...ctx, state: { ...ctx.state, selectedSessionId: null } };
  handleCollectionEvent(idle, source, new MessageEvent("collection", { data: JSON.stringify({ type: "model_catalog_changed", details: {} }) }));
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.deepEqual(urls, ["/api/models"], "without a selected session only the model catalog reloads");
});

const entry = (fields) => ({ id: "acme", name: "Acme", configured: false, canLogout: false, methods: {}, ...fields });

test("provider credential state names its source and never a value", () => {
  assert.deepEqual(providerAuthStatus(entry({})), { state: "none", text: "未登录" });
  assert.deepEqual(providerAuthStatus(entry({ configured: true, source: "stored", activeType: "oauth" })), { state: "oauth", text: "已登录 OAuth" });
  assert.deepEqual(providerAuthStatus(entry({ configured: true, source: "stored", activeType: "api_key" })), { state: "api_key", text: "已配置 API Key" });
  assert.deepEqual(providerAuthStatus(entry({ configured: true, source: "environment", sourceLabel: "ACME_API_KEY" })), { state: "environment", text: "环境变量（ACME_API_KEY）" });
  assert.equal(providerAuthStatus(entry({ configured: true, source: "models_json_command" })).text, "models.json");
  assert.equal(providerAuthStatus(entry({ configured: true, source: "models_json_key" })).state, "models_json");
});

test("the provider filter matches every word against name and ID", () => {
  const list = [entry({}), entry({ id: "openai-codex", name: "ChatGPT Plus/Pro" }), entry({ id: "anthropic", name: "Anthropic" })];
  assert.equal(filterProviders(list, "  "), list);
  assert.deepEqual(filterProviders(list, "CODEX").map((item) => item.id), ["openai-codex"]);
  assert.deepEqual(filterProviders(list, "chatgpt codex").map((item) => item.id), ["openai-codex"]);
  assert.deepEqual(filterProviders(list, "an"), [list[2]]);
});

test("a 409 for a second login names the running one; other failures do not", () => {
  assert.equal(activeLoginId(new RequestError("busy", 409, { code: "CONFLICT", details: { activeLoginId: "L1" } })), "L1");
  assert.equal(activeLoginId(new RequestError("busy", 409, { code: "CONFLICT" })), null);
  assert.equal(activeLoginId(new RequestError("bad", 400, { code: "INVALID", details: { activeLoginId: "L1" } })), null);
  assert.equal(activeLoginId(new Error("x")), null);
});
