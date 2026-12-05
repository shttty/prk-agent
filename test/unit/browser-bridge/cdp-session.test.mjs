import assert from "node:assert/strict";
import { test } from "node:test";
import { assembleCdpSession } from "../../../src/browser-bridge/cdp/assemble-cdp-session.ts";
import { parseCdpCommand } from "../../../src/browser-bridge/cdp/parse-cdp-command.ts";
import { applyExtensionMessage } from "../../../src/browser-bridge/connection/apply-extension-message.ts";

const existing = { targetId: "p-1", tabId: 1, sessionId: "s-1", url: "about:blank", title: "Old", shared: true };
const created = { ...existing, targetId: "p-2", tabId: 2, sessionId: "s-2", title: "Created" };

test("browser identity, discovery, and flat attachment use the default context", async () => {
  const { dispatch, receive, frames, options } = fixture();
  const version = await dispatch("Browser.getVersion");
  assert.equal(version.product, "Chrome/147.0.0.0");
  assert.equal(version.userAgent, options.userAgent);
  assert.deepEqual(await dispatch("Browser.setDownloadBehavior", { behavior: "allowAndName" }), {});
  for (const method of ["Browser.getWindowForTarget", "Browser.getWindowBounds", "Browser.setWindowBounds"]) {
    assert.equal((await dispatch(method)).error.code, -32601);
  }
  assert.deepEqual(await dispatch("Target.getBrowserContexts"), { browserContextIds: [] });
  assert.equal((await dispatch("Target.getTargetInfo")).targetInfo.type, "browser");
  assert.equal((await dispatch("Target.getTargetInfo", { targetId: existing.targetId })).targetInfo.browserContextId, "default");
  assert.equal((await dispatch("Target.getTargetInfo", { targetId: "other" })).error.code, -32000);
  assert.equal((await dispatch("Target.disposeBrowserContext", { browserContextId: "default" })).error.code, -32000);
  await dispatch("Target.setDiscoverTargets", { discover: true });
  await dispatch("Target.setAutoAttach", { flatten: true, autoAttach: true, waitForDebuggerOnStart: true });
  const [found, attached] = frames.filter((frame) => frame.method);
  assert.deepEqual(found, { method: "Target.targetCreated", params: { targetInfo: {
    targetId: existing.targetId, type: "page", title: existing.title, url: existing.url, attached: false, canAccessOpener: false, browserContextId: "default",
  } } });
  assert.deepEqual(attached, { method: "Target.attachedToTarget", params: {
    sessionId: existing.sessionId, waitingForDebugger: false, targetInfo: { ...found.params.targetInfo, attached: true },
  } });
  assert.deepEqual(await dispatch("Target.getTargets"), { targetInfos: [attached.params.targetInfo] });
  assert.deepEqual(await dispatch("Target.attachToTarget", { targetId: existing.targetId, flatten: true }), { sessionId: existing.sessionId });
  await dispatch("Target.detachFromTarget", { sessionId: existing.sessionId });
  receive({ type: "tabUpdated", tab: { ...existing, title: "Updated" } });
  assert.deepEqual(frames.filter((frame) => frame.method).map((frame) => frame.method), [
    "Target.targetCreated", "Target.attachedToTarget", "Target.detachedFromTarget", "Target.targetInfoChanged",
  ]);
});

for (const order of ["extension detaches first", "extension detaches after response"]) {
  test(`close emits one detach and destroy per client when ${order}`, async () => {
    const detached = { type: "tabDetached", targetId: created.targetId, sessionId: created.sessionId };
    const { dispatch, receive, frames, options, peer } = fixture((command, handle) => {
      if (command.type === "createTab") {
        assert.equal(command.url, "about:blank");
        handle({ type: "tabAttached", tab: created });
        return { targetId: created.targetId };
      }
      assert.equal(command.targetId, created.targetId);
      if (command.type === "closeTab" && order === "extension detaches first") handle(detached);
      return {};
    });
    const peerFrames = await peer();
    await dispatch("Target.setDiscoverTargets", { discover: true });
    await dispatch("Target.setAutoAttach", { autoAttach: true, flatten: true });
    assert.deepEqual(await dispatch("Target.createTarget", { url: "about:blank" }), { targetId: created.targetId });
    assert.ok(frames.some(({ method, params }) => method === "Target.attachedToTarget" && params.targetInfo.targetId === created.targetId));
    assert.deepEqual(await dispatch("Target.activateTarget", { targetId: created.targetId }), {});
    assert.deepEqual(await dispatch("Target.closeTarget", { targetId: created.targetId }), { success: true });
    assert.equal(options.tabs.has(created.targetId), false);
    receive(detached);
    for (const clientFrames of [frames, peerFrames]) assert.deepEqual(clientFrames.filter(({ method, params }) =>
      ["Target.detachedFromTarget", "Target.targetDestroyed"].includes(method) && params.targetId === created.targetId), [
      { method: "Target.detachedFromTarget", params: { targetId: created.targetId, sessionId: created.sessionId } },
      { method: "Target.targetDestroyed", params: { targetId: created.targetId } },
    ]);
  });
}

test("session CDP forwards command, result, errors and events unchanged and never enables Runtime by itself", async () => {
  const commands = [];
  const { dispatch, receive, frames } = fixture((command) => {
    commands.push(command);
    if (command.method === "Runtime.enable") throw Object.assign(new Error("command failed"), { code: -32002 });
    return { result: { value: 42 } };
  });
  await dispatch("Target.setAutoAttach", { autoAttach: true, flatten: true });
  assert.deepEqual(commands, []);
  const sessionId = "nested-session";
  const params = { expression: "6*7", returnByValue: true };
  const event = { sessionId, method: "Runtime.consoleAPICalled", params: { args: [{ value: "message" }] } };
  receive({ type: "cdpEvent", ...event });
  assert.deepEqual(frames.at(-1), event);
  assert.deepEqual(await dispatch("Runtime.evaluate", params, sessionId), { result: { value: 42 } });
  assert.equal(frames.at(-1).sessionId, sessionId);
  assert.deepEqual(commands[0], { type: "cdpCommand", sessionId, method: "Runtime.evaluate", params });
  assert.deepEqual(await dispatch("Runtime.enable", undefined, sessionId), { error: { code: -32002, message: "command failed" } });
  assert.equal(commands[1].method, "Runtime.enable");
});

test("CDP envelopes reject non-commands before dispatch", () => {
  const command = { id: 19, sessionId: "root", method: "DOM.getDocument", params: { depth: 2 } };
  assert.deepEqual(parseCdpCommand(JSON.stringify(command)), command);
  for (const frame of ["{", "null", JSON.stringify({ ...command, id: "19" }), JSON.stringify({ ...command, params: [] }), JSON.stringify({ ...command, result: {} })]) {
    assert.equal(parseCdpCommand(frame), undefined);
  }
});

function fixture(onRequest = () => assert.fail("unexpected extension request")) {
  const frames = [];
  const sessions = [];
  let id = 0;
  const options = {
    id: "browser", name: "Office", userAgent: "Mozilla/5.0 Chrome/147.0.0.0 Safari/537.36",
    tabs: new Map([[existing.targetId, existing]]), requests: { pending: new Map() },
    ready: { receive(message) { for (const session of sessions) session.receive(message); } },
    async request(command) { return onRequest(command, receive); },
    detachTarget(targetId, sessionId) { receive({ type: "tabDetached", targetId, sessionId }); },
  };
  const client = addClient(frames);
  return { frames, options, receive, dispatch: (...args) => dispatch(client, frames, ...args), async peer() {
    const output = [];
    const peer = addClient(output);
    await dispatch(peer, output, "Target.setDiscoverTargets", { discover: true });
    await dispatch(peer, output, "Target.setAutoAttach", { autoAttach: true });
    return output;
  } };

  function addClient(output) {
    const session = assembleCdpSession(options, (frame) => output.push(frame));
    sessions.push(session);
    return session;
  }
  function receive(message) { applyExtensionMessage(options, message); }
  async function dispatch(client, output, method, params, sessionId) {
    const request = ++id;
    await client.dispatch({ id: request, method, params, sessionId });
    const response = output.find((frame) => frame.id === request);
    return response.error ? { error: response.error } : response.result;
  }
}
