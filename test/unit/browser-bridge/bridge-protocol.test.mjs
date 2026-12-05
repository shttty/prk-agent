import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { WebSocket } from "ws";
import { acceptBrowser } from "../../../src/browser-bridge/connection/accept-browser.ts";
import { test } from "node:test";
import { normalizeBrowserName } from "../../../src/browser-bridge/normalize-browser-name.ts";
import { parseExtensionFrame } from "../../../src/browser-bridge/protocol/parse-extension-frame.ts";
import { applyExtensionMessage } from "../../../src/browser-bridge/connection/apply-extension-message.ts";
import { requestBrowser } from "../../../src/browser-bridge/connection/request-browser.ts";
import { rejectBrowserRequests } from "../../../src/browser-bridge/connection/reject-browser-requests.ts";

const tab = { targetId: "target-a", tabId: 2, sessionId: "session-a", url: "about:blank", title: "", shared: true };
const parse = (frame) => parseExtensionFrame(JSON.stringify(frame));

test("device names trim spaces but reject control characters, blank and long names", () => {
  assert.equal(normalizeBrowserName("  公司电脑  "), "公司电脑");
  assert.equal(normalizeBrowserName("x".repeat(80)), "x".repeat(80));
  for (const name of [" ", "bad\n", "bad\x7f", "bad\u0080", "bad\ufffd", "x".repeat(81)]) {
    assert.equal(normalizeBrowserName(name), undefined);
  }
});

test("extension parser accepts all documented text envelopes", () => {
  for (const frame of [
    { type: "hello", name: "Office", userAgent: "Chrome", debugConsole: false, tabs: [tab] },
    { type: "settingsUpdated", name: "Office", debugConsole: true },
    { type: "tabAttached", tab }, { type: "tabUpdated", tab },
    { type: "tabDetached", targetId: tab.targetId, sessionId: tab.sessionId, reason: "target_closed" },
    { type: "cdpResponse", id: 1, result: null }, { type: "cdpResponse", id: 2, error: { code: -32000, message: "closed" } },
    { type: "cdpEvent", sessionId: tab.sessionId, method: "Page.loadEventFired", params: { timestamp: 1 } },
    { type: "pong" },
  ]) assert.deepEqual(parse(frame), frame);
  assert.deepEqual(parse({ type: "settingsUpdated", name: " Office " }), { type: "settingsUpdated", name: "Office" });
});

test("extension parser rejects malformed, unknown and ambiguous envelopes", () => {
  assert.equal(parseExtensionFrame("{"), undefined);
  for (const frame of [
    null, [], { type: "bad" }, { type: "pong", extra: true }, { type: "hello" },
    { type: "hello", tabs: [tab, tab] }, { type: "settingsUpdated", name: " " },
    { type: "settingsUpdated", debugConsole: "true" }, { type: "tabAttached", tab: { ...tab, tabId: -1 } },
    { type: "tabUpdated", tab: { ...tab, private: true } }, { type: "tabDetached", targetId: tab.targetId },
    { type: "cdpResponse", id: 1.2 }, { type: "cdpResponse", id: 0 },
    { type: "cdpResponse", id: 1, error: { message: 2 } },
    { type: "cdpResponse", id: 1, result: null, error: { message: "closed" } },
    { type: "cdpEvent", sessionId: tab.sessionId, method: "" },
  ]) assert.equal(parse(frame), undefined, JSON.stringify(frame));
});

test("responses match the request ID; detach rejects only the matching tab session", async () => {
  const { browser, frames, request } = requestFixture();
  const detached = request({ type: "cdpCommand", sessionId: tab.sessionId, method: "Page.enable" });
  const close = request({ type: "closeTab", targetId: tab.targetId });
  applyExtensionMessage(browser, { type: "tabDetached", targetId: tab.targetId, sessionId: "previous-session" });
  assert.equal(browser.tabs.get(tab.targetId), tab);
  applyExtensionMessage(browser, { type: "tabDetached", targetId: tab.targetId, sessionId: tab.sessionId });
  await assert.rejects(detached, /tab detached.*outcome unknown/);
  assert.equal(browser.tabs.has(tab.targetId), false);
  applyExtensionMessage(browser, { type: "cdpResponse", id: frames[0].id, result: "late" });
  applyExtensionMessage(browser, { type: "cdpResponse", id: frames[1].id, result: { success: true } });
  assert.deepEqual(await close, { success: true });
  const error = request({ type: "createTab" });
  applyExtensionMessage(browser, { type: "cdpResponse", id: frames[2].id, error: { code: -32000, message: "failed" } });
  await assert.rejects(error, { message: "failed", code: -32000 });
});

test("capacity rejection sends nothing; the disconnect path settles every pending request", async () => {
  const { browser, frames, request } = requestFixture();
  const pending = Array.from({ length: 256 }, () => request({ type: "createTab" }));
  await assert.rejects(request({ type: "createTab" }), /Too many pending/);
  assert.equal(frames.length, 256);
  const outcomes = Promise.allSettled(pending);
  const disconnected = new Error("Browser disconnected");
  rejectBrowserRequests(browser.requests, disconnected);
  for (const outcome of await outcomes) assert.deepEqual(outcome, { status: "rejected", reason: disconnected });
  assert.equal(browser.requests.pending.size, 0);
});

test("timeout is per request and frees its slot without replay", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { browser, frames, request } = requestFixture();
  const timedOut = assert.rejects(request({ type: "createTab" }), /timed out.*outcome unknown/);
  t.mock.timers.tick(30_000);
  await timedOut;
  assert.equal(browser.requests.pending.size, 0);
  assert.equal(frames.length, 1);
});

test("heartbeat sends ping at 15s and retires a silent browser at 45s", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const { socket, frames } = socketFixture();
  const browserState = { browsers: new Map(), retiring: new Set() };
  acceptBrowser(browserState, socket, "Office");
  assert.equal(frames[0].type, "welcome");
  t.mock.timers.tick(14_999);
  assert.equal(frames.length, 1);
  t.mock.timers.tick(1);
  assert.deepEqual(frames[1], { type: "ping" });
  t.mock.timers.tick(15_000);
  t.mock.timers.tick(14_999);
  assert.equal(browserState.browsers.size, 1);
  t.mock.timers.tick(1);
  assert.equal(browserState.browsers.size, 0);
  assert.equal(socket.readyState, WebSocket.CLOSED);
});

test("disconnect rejects live commands and closes an endpoint that finishes attaching late", async () => {
  const { socket, frames } = socketFixture();
  const attaching = Promise.withResolvers();
  const browserState = { browsers: new Map(), retiring: new Set(), attachEndpoint: () => attaching.promise };
  acceptBrowser(browserState, socket, "Office");
  const [browser] = browserState.browsers.values();
  const pending = assert.rejects(browser.request({ type: "createTab" }), /disconnected.*outcome unknown/);
  socket.terminate();
  await pending;
  assert.equal(browserState.browsers.size, 0);
  let closed = 0;
  attaching.resolve({ close: () => { closed++; } });
  await Promise.all(browserState.retiring);
  assert.equal(closed, 1);
  assert.deepEqual(frames, [{ type: "createTab", id: 1 }]);
});

function socketFixture() {
  const frames = [];
  const socket = Object.assign(new EventEmitter(), {
    readyState: WebSocket.OPEN,
    bufferedAmount: 0,
    send(text) { frames.push(JSON.parse(text)); },
    terminate() { this.readyState = WebSocket.CLOSED; this.emit("close", 1006); },
  });
  return { socket, frames };
}

function requestFixture() {
  const frames = [];
  const requests = { nextId: 1, pending: new Map() };
  const browser = { requests, tabs: new Map([[tab.targetId, tab]]) };
  return { browser, frames, request: (command) => requestBrowser(requests, (frame) => frames.push(frame), command) };
}
