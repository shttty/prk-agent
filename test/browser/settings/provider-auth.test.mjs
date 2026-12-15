import assert from "node:assert/strict";
import test from "node:test";
import { join } from "node:path";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";
import { until } from "../../fixtures/until.mjs";

const OAUTH_ACCESS = "oauth-access-browser-secret-913";
const OAUTH_REFRESH = "oauth-refresh-browser-secret-824";
const API_KEY = "sk-browser-secret-key-735";
const CALLBACK = "http://127.0.0.1:4321/?state=st-1&code=ok-code";

// A provider whose OAuth shows a link, an authorization URL and a device code, then waits for a pasted callback; its
// API key login asks for a secret. Its catalog gains `ctrl-pro` once a credential exists.
function controlledProvider() {
  const base = { id: "ctrl-base", name: "Controlled Base", api: "openai-completions", provider: "controlled-auth", baseUrl: "http://127.0.0.1:1", reasoning: false, input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 32_000, maxTokens: 4096 };
  let discovered = false;
  return {
    id: "controlled-auth", name: "Controlled Auth Provider",
    auth: {
      oauth: {
        name: "Controlled OAuth", loginLabel: "Sign in with Controlled",
        async login(interaction) {
          interaction.notify({ type: "progress", message: "Starting controlled OAuth" });
          interaction.notify({ type: "info", message: "Open the link and paste the callback URL.", links: [{ url: "https://auth.example.test/authorize?state=st-1", label: "Authorize" }] });
          interaction.notify({ type: "auth_url", url: "https://auth.example.test/consent", instructions: "Approve, then paste the address you land on." });
          interaction.notify({ type: "device_code", userCode: "WXYZ-1234", verificationUri: "https://auth.example.test/device" });
          const pasted = await interaction.prompt({ type: "manual_code", message: "Paste callback URL", placeholder: "http://127.0.0.1/?code=..." });
          if (pasted.trim() !== CALLBACK) throw new Error("unexpected callback");
          return { type: "oauth", access: OAUTH_ACCESS, refresh: OAUTH_REFRESH, expires: Date.now() + 3_600_000 };
        },
        async refresh(credential) { return credential; },
        async toAuth(credential) { return { apiKey: credential.access }; },
      },
      apiKey: {
        name: "Controlled API Key",
        async login(interaction) { return { type: "api_key", key: (await interaction.prompt({ type: "secret", message: "Enter API key", placeholder: "sk-..." })).trim() }; },
        async check({ credential }) { return credential?.key ? { type: "api_key", source: "Pi auth store" } : undefined; },
        async resolve({ credential }) { return credential?.key ? { auth: { apiKey: credential.key }, source: "Pi auth store" } : undefined; },
      },
    },
    getModels: () => (discovered ? [base, { ...base, id: "ctrl-pro", name: "Controlled Pro" }] : [base]),
    async refreshModels(context) { if (context.credential) await context.publish({ update: () => { discovered = true; } }); },
    stream() { throw new Error("unused"); },
    streamSimple() { throw new Error("unused"); },
  };
}

for (const phone of [false, true]) {
  test(`/login opens 模型源 without reaching the session; OAuth, API key, cancel and logout at ${phone ? 390 : 1440}px`, async (t) => {
    const f = await browserFixture(t, { phone, config: { session: { idleTimeoutMs: 1_500 } }, init: (page) => page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" }) });
    f.modelRuntime.registerNativeProvider(controlledProvider());
    const { page } = f;
    const id = await f.create("Provider login");
    await until(async () => (await f.request("state", { sessionId: id })).state === "sleeping", "session sleeps");
    const posts = [];
    page.on("request", (request) => { if (request.method() === "POST") posts.push(new URL(request.url()).pathname); });
    const sessionPosts = (kind) => posts.filter((path) => path === `/api/sessions/${id}/${kind}`).length;
    await f.open(id);
    const composer = page.locator("#composer");
    await composer.locator("xpath=.").waitFor();
    await page.locator('#composer[data-status="sleeping"]').waitFor();

    // The "/" menu lists both shortcuts; submitting one opens settings and leaves the session alone.
    await composer.fill("/log");
    const menu = page.locator("#native-candidate-list");
    assert.deepEqual(await menu.locator(".pi-command-name").allTextContents(), ["/login", "/logout"]);
    await composer.fill("/login ");
    await page.waitForTimeout(100);
    const wakesBefore = sessionPosts("wake");
    await composer.press("Enter");
    const section = page.locator('#settings-content[data-section="provider-auth"]');
    await section.waitFor();
    assert.equal(await composer.textContent(), "");
    await page.waitForTimeout(300);
    assert.equal(sessionPosts("send"), 0, "no /send");
    assert.equal(sessionPosts("native"), 0, "no native command");
    assert.equal(sessionPosts("wake"), wakesBefore, "submitting /login adds no wake");
    assert.equal(await page.locator("#messages .pi-message-user").count(), 0, "nothing written to the transcript");

    const row = page.locator('[data-provider="controlled-auth"]');
    await section.locator('#provider-auth-settings:not([data-loading])').waitFor();
    assert.equal(await row.count(), 0);
    await section.locator('[data-action="add-provider"]').click();
    await row.waitFor();
    assert.equal(await row.getAttribute("data-auth-state"), "none");
    await page.locator('[data-action="filter-providers"]').fill("no-such-provider");
    await row.waitFor({ state: "detached" });
    await page.locator('[data-action="filter-providers"]').fill("CONTROLLED auth");
    await row.waitFor();
    assert.equal(await page.locator("[data-provider]").count(), 1);

    // OAuth: links open in a new tab, Escape closes only the login dialog, the row resumes the running login.
    await row.locator('[data-action="login-oauth"]').click();
    const dialog = page.locator("#provider-login-dialog");
    const prompt = dialog.locator('#provider-login-prompt[data-prompt-type="manual_code"]');
    await prompt.waitFor();
    const link = dialog.locator('[data-login-event="info"] a[data-action="open-login-link"]');
    assert.equal(await link.getAttribute("href"), "https://auth.example.test/authorize?state=st-1");
    assert.equal(await link.getAttribute("target"), "_blank");
    assert.equal(await dialog.locator('[data-login-event="auth_url"] a').getAttribute("href"), "https://auth.example.test/consent");
    assert.equal(await dialog.locator("[data-user-code]").innerText(), "WXYZ-1234");
    assert.equal(await dialog.locator('[data-action="copy-login-link"]').count(), 3);
    assert.equal(await dialog.locator('[data-action="copy-user-code"]').count(), 1);
    await prompt.locator("#provider-login-input").press("Escape");
    await dialog.waitFor({ state: "detached" });
    // The modal root has no box of its own; its page and close button show whether it is still open.
    assert(await section.isVisible() && await page.locator("#close-settings").isVisible(), "Escape leaves the settings dialog open");
    await row.locator('[data-action="resume-login"]').click();
    await prompt.locator("#provider-login-input").fill(CALLBACK);
    await prompt.locator('[data-action="submit-login-input"]').click();
    await dialog.locator('#provider-login-result[data-result="succeeded"]').waitFor();
    const evidence = process.env.PI_TEST_WEB_EVIDENCE;
    if (evidence) await page.screenshot({ path: join(evidence, `provider-login-${phone ? "phone" : "desktop"}.png`) });
    await dialog.locator('[data-action="close-login"]').click();
    await page.locator('[data-provider="controlled-auth"][data-auth-state="oauth"][data-action="edit-provider"]').waitFor();
    await assertNoSecrets(page);

    // The model picker gains the provider's discovered model without a reload.
    await page.locator("#close-settings").click();
    await section.waitFor({ state: "detached" });
    await page.locator("#chat-model-select").click();
    await page.locator('[data-model-option="controlled-auth/ctrl-pro"]').waitFor();
    await page.keyboard.press("Escape");

    // Logout asks once, then the model disappears again.
    const reopen = async () => {
      await composer.fill("/logout");
      await composer.press("Enter");
      await section.waitFor();
    };
    await reopen();
    await row.click();
    assert.equal(await row.locator('[data-action="login-api-key"]').count(), 0);
    await row.locator('[data-action="logout"]').click();
    await row.locator('[data-confirm="logout"]').waitFor();
    await row.locator('[data-action="confirm-logout"]').click();
    await row.waitFor({ state: "detached" });

    // API key: a masked field that is never autofilled and is empty again once sent.
    await section.locator('[data-action="add-provider"]').click();
    await row.locator('[data-action="login-api-key"]').click();
    const secret = dialog.locator('#provider-login-prompt[data-prompt-type="secret"] #provider-login-input');
    assert.equal(await secret.getAttribute("type"), "password");
    assert.equal(await secret.getAttribute("autocomplete"), "off");
    await secret.fill(API_KEY);
    await dialog.locator('[data-action="submit-login-input"]').click();
    await dialog.locator('#provider-login-result[data-result="succeeded"]').waitFor();
    await dialog.locator('[data-action="close-login"]').click();
    await page.locator('[data-provider="controlled-auth"][data-auth-state="api_key"]').waitFor();
    await assertNoSecrets(page);

    await section.locator('[data-action="add-provider"]').click();
    // Cancelling a running login ends it on the Gateway and offers a retry.
    await row.locator('[data-action="login-oauth"]').click();
    await prompt.waitFor();
    await dialog.locator('[data-action="cancel-login"]').click();
    await dialog.locator('#provider-login-result[data-result="cancelled"]').waitFor();
    await dialog.locator('[data-action="retry-login"]').waitFor();
    await dialog.locator('[data-action="close-login"]').click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(await row.locator('[data-action="resume-login"]').count(), 0);
    assert.equal(sessionPosts("send"), 0);
    if (phone) {
      const box = await page.locator("#settings-provider-auth").boundingBox();
      assert(box && box.width <= 390, `phone page width ${box?.width}`);
    }
  });
}

async function assertNoSecrets(page) {
  const html = await page.content();
  for (const secret of [OAUTH_ACCESS, OAUTH_REFRESH, API_KEY]) assert.equal(html.includes(secret), false, "credential value in the DOM");
}
