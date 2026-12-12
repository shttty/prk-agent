import assert from "node:assert/strict";
import test from "node:test";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";

const input = "#composer";
const users = "#messages .pi-message-user";
const firstMessage = "Lost before arrival";
const lostReply = "Admitted, reply lost";
const resent = "Resent once";

// REQ-6/7/8: only the real Gateway can confirm admission or withdraw an unseen request. A reload is not a resend.
test("send outcomes stay with the message until explicitly resolved", async (t) => {
  const f = await browserFixture(t);
  const { page } = f;
  const open = async (id) => {
    await page.goto("about:blank");
    await f.open(id);
  };

  await t.test("an unsettled send survives reload, then becomes a failed bubble or one delivered message", async () => {
    const id = await f.create("Send outcome after reloading");
    const sendPath = `/api/sessions/${id}/send`;
    const statusPath = `${sendPath}-status`;
    const posts = [];
    const statuses = [];
    const statusGate = Promise.withResolvers();
    await open(id);
    await page.route(`**${sendPath}`, async (route) => {
      const body = route.request().postDataJSON();
      posts.push(body);
      if (posts.length === 1) return route.abort("connectionreset");
      if (body.message === lostReply) {
        const response = await route.fetch();
        assert.equal((await response.json()).accepted, true);
        return route.abort("connectionreset");
      }
      return route.continue();
    });
    // The prior page's last mirrored editor write can survive while its newer clear never reaches the Gateway.
    const editorPath = `/api/sessions/${id}/native`;
    const heldClear = Promise.withResolvers();
    const mirrored = page.waitForResponse((response) => {
      const request = response.request();
      if (request.method() !== "POST" || new URL(request.url()).pathname !== editorPath) return false;
      const { args } = request.postDataJSON();
      return args?.operation === "editor" && args.text === firstMessage;
    });
    void mirrored.catch(() => {});
    await page.route(`**${editorPath}`, async (route) => {
      const args = route.request().postDataJSON()?.args;
      if (args?.operation === "editor" && args.text === "") await heldClear.promise;
      await route.continue().catch(() => {});
    });
    await page.route(`**${statusPath}`, async (route) => {
      statuses.push(route.request().postDataJSON().requestId);
      await statusGate.promise;
      await route.continue().catch(() => {});
    });
    try {
      await submit(page, firstMessage);
      assert.equal((await mirrored).ok(), true);
      await assertLocal(page, firstMessage, "unknown");
      await reload(page);
      await assertLocal(page, firstMessage, "unknown");
      heldClear.resolve();
      assert.equal(posts.length, 1, "reload must not replay the send");
      statusGate.resolve();
      await assertLocal(page, firstMessage, "failed");
      const [original] = posts;
      assert(statuses.length > 0 && statuses.every((id) => id === original.requestId));
      const late = await f.request("send", { ...original, sessionId: id });
      assert.equal(late.accepted, false, JSON.stringify(late));
      assert.equal(posts.length, 1, "status reconciliation must not replay the send");

      const statusCount = statuses.length;
      await reload(page);
      const failed = await assertLocal(page, firstMessage, "failed");
      await failed.locator('[data-action="resend-local"]').click();
      await assertDelivered(page, firstMessage);
      assert.equal(posts.length, 2);
      assert.equal(posts[1].message, firstMessage);
      assert.notEqual(posts[1].requestId, original.requestId);
      assert.equal(statuses.length, statusCount, "a failed send goes straight to a fresh POST");

      const lost = page.waitForEvent("requestfailed", (request) =>
        new URL(request.url()).pathname === sendPath && request.postDataJSON().message === lostReply);
      void lost.catch(() => {});
      await submit(page, lostReply);
      assert.match((await lost).failure().errorText, /ERR_CONNECTION_RESET/);
      await assertDelivered(page, lostReply);
      await reload(page);
      await assertDelivered(page, firstMessage);
      await assertDelivered(page, lostReply);
      assert.equal(posts.length, 3, "lost receipt and reload must not replay an admitted message");
    } finally { statusGate.resolve(); heldClear.resolve(); }
  });

  await t.test("resending unknown checks the original request before posting a new one", async () => {
    const id = await f.create("Resend send outcome");
    const sendPath = `/api/sessions/${id}/send`;
    const posts = [];
    const statusGate = Promise.withResolvers();
    await open(id);
    await page.route(`**${sendPath}`, (route) => {
      posts.push(route.request().postDataJSON());
      return posts.length === 1 ? route.abort("connectionreset") : route.continue();
    });
    await page.route(`**${sendPath}-status`, async (route) => {
      await statusGate.promise;
      await route.continue().catch(() => {});
    });
    try {
      const checking = statusRequest(page, sendPath);
      await submit(page, resent);
      const unknown = await assertLocal(page, resent, "unknown");
      await unknown.locator('[data-action="resend-local"]').click();
      const [original] = posts;
      assert.equal((await checking).postDataJSON().requestId, original.requestId);
      assert.equal(posts.length, 1, "retry reached admission before the prior request was checked");
      statusGate.resolve();
      await assertDelivered(page, resent);
      assert.equal(posts.length, 2);
      assert.equal(posts[1].message, resent);
      assert.notEqual(posts[1].requestId, original.requestId);
      const late = await f.request("send", { ...original, sessionId: id });
      assert.equal(late.accepted, false, JSON.stringify(late));
      await reload(page);
      await assertDelivered(page, resent);
      assert.equal(posts.length, 2);
    } finally { statusGate.resolve(); }
  });

  await t.test("editing unknown moves text to the composer without waiting or posting", async () => {
    const id = await f.create("Edit send outcome");
    const sendPath = `/api/sessions/${id}/send`;
    const posts = [];
    const statusGate = Promise.withResolvers();
    await open(id);
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.route(`**${sendPath}`, (route) => {
      posts.push(route.request().postDataJSON());
      return posts.length === 1 ? route.abort("connectionreset") : route.continue();
    });
    await page.route(`**${sendPath}-status`, async (route) => {
      await statusGate.promise;
      await route.abort("connectionreset").catch(() => {});
    });
    const message = "Edit without confirmation";
    const changed = `Edited: ${message}`;
    try {
      const checking = statusRequest(page, sendPath);
      await submit(page, message);
      const unknown = await assertLocal(page, message, "unknown");
      assert.equal((await checking).postDataJSON().requestId, posts[0].requestId);
      await unknown.locator('[data-action="copy-message"]').click();
      await page.waitForFunction(async (message) => (await navigator.clipboard.readText()) === message, message);
      await unknown.locator('[data-action="edit-local"]').click();
      // Status transport is still stalled; editing is local and must not wait or send anything.
      await page.waitForFunction(({ input, message }) => document.querySelector(input)?.innerText === message, { input, message });
      await unknown.waitFor({ state: "detached" });
      assert.equal(posts.length, 1, "editing must not submit until the user sends");
      await submit(page, changed);
      await assertDelivered(page, changed);
      assert.equal(posts.length, 2);
      assert.equal(posts[1].message, changed);
      assert.notEqual(posts[1].requestId, posts[0].requestId);
      assert.equal(await bubble(page, message).count(), 0, "editing must not replay the original text");
    } finally { statusGate.resolve(); }
  });
});

function statusRequest(page, sendPath) {
  const request = page.waitForRequest((request) => new URL(request.url()).pathname === `${sendPath}-status`);
  void request.catch(() => {});
  return request;
}

async function reload(page) {
  await page.reload();
  await page.locator("#chat-model-select:not(:disabled)").waitFor();
}

async function submit(page, message) {
  await page.locator(input).fill(message);
  await page.locator("#send-message").click();
}

function bubble(page, message, suffix = "") {
  return page.locator(`${users}${suffix}`).filter({ has: page.getByText(message, { exact: true }) });
}

async function assertLocal(page, message, outcome) {
  const local = bubble(page, message, `[data-pending]:has(.pi-message-actions [data-send-state="${outcome}"])`);
  await local.waitFor();
  for (const action of ["resend-local", "edit-local", "copy-message"]) await local.locator(`[data-action="${action}"]`).waitFor();
  assert.equal(await bubble(page, message).count(), 1);
  assert.equal(await page.locator(input).textContent(), "", "the composer must not silently restore the message");
  assert.equal(await page.locator(`#composer-form :is([data-send-state], [data-action="resend-local"], [data-action="edit-local"])`).count(), 0);
  return local;
}

async function assertDelivered(page, message) {
  await bubble(page, message, "[data-entry-id]").waitFor();
  assert.equal(await bubble(page, message).count(), 1, message);
  assert.equal(await page.locator(input).textContent(), "");
}
