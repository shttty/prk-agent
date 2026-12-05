import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { WebSocket } from "ws";

export async function connectChromiumExtension(t, webUrl, chromium) {
  const pages = new Map();
  const sessions = new Map();
  let nextTabId = 1;
  const url = new URL("/api/browser-bridge/ws?name=Chromium", webUrl);
  url.protocol = "ws:";
  const socket = new WebSocket(url, { origin: webUrl });
  socket.on("error", (error) => t.diagnostic(`Extension WebSocket: ${error.message}`));
  t.after(() => {
    socket.terminate();
    for (const page of pages.values()) page.debuggerSocket.terminate();
  });
  const [raw] = await once(socket, "message", { signal: AbortSignal.timeout(5000) });
  const welcome = JSON.parse(raw.toString());
  socket.on("message", (data) => void handle(JSON.parse(data.toString())));

  let initial;
  for (let attempt = 0; attempt < 50 && !initial; attempt++) {
    [initial] = await chromium.listPages();
    if (!initial) await delay(20);
  }
  assert(initial, "Chromium did not open the initial page");
  const tab = await attachPage(initial, true);
  send({ type: "hello", tabs: [tab] });
  return { welcome, tab };

  async function attachPage(target, shared) {
    const tab = {
      targetId: target.id, tabId: nextTabId++, sessionId: randomUUID(), url: target.url, title: target.title, shared,
    };
    const debuggerSocket = new WebSocket(target.webSocketDebuggerUrl);
    const page = { tab, debuggerSocket };
    pages.set(tab.targetId, page);
    sessions.set(tab.sessionId, { page });
    debuggerSocket.on("error", (error) => t.diagnostic(`Chromium page WebSocket: ${error.message}`));
    debuggerSocket.on("message", (data) => forwardDebuggerMessage(page, JSON.parse(data.toString())));
    await once(debuggerSocket, "open", { signal: AbortSignal.timeout(5000) });
    return tab;
  }

  function forwardDebuggerMessage(page, { id, sessionId = page.tab.sessionId, method, params, result, error }) {
    if (id !== undefined) {
      send(error
        ? { type: "cdpResponse", id, error: { message: error.message } }
        : { type: "cdpResponse", id, result: result ?? {} });
      return;
    }
    if (!sessions.has(sessionId)) return;
    if (method === "Target.attachedToTarget") sessions.set(params.sessionId, { page, parent: sessionId });
    if (method === "Target.detachedFromTarget") forgetSession(params.sessionId);
    send({ type: "cdpEvent", sessionId, method, params });
  }

  function forgetSession(sessionId) {
    sessions.delete(sessionId);
    for (const [childId, route] of sessions) {
      if (route.parent === sessionId) forgetSession(childId);
    }
  }

  async function handle({ type, id, sessionId, method, params, targetId, url = "about:blank" }) {
    if (type === "ping") return send({ type: "pong" });
    try {
      if (type === "cdpCommand") {
        const route = sessions.get(sessionId);
        assert(route, `Unknown debugger session ${sessionId}`);
        route.page.debuggerSocket.send(JSON.stringify({ id, method, params, sessionId: route.parent ? sessionId : undefined }));
        return;
      }
      let result = {};
      if (type === "createTab") {
        const tab = await attachPage(await chromium.createPage(url), false);
        send({ type: "tabAttached", tab });
        result = { targetId: tab.targetId };
      } else {
        const page = pages.get(targetId);
        assert(page, `Unknown browser target ${targetId}`);
        if (type === "closeTab") {
          const closed = once(page.debuggerSocket, "close", { signal: AbortSignal.timeout(5000) });
          await Promise.all([chromium.closePage(targetId), closed]);
          pages.delete(targetId);
          forgetSession(page.tab.sessionId);
          send({ type: "tabDetached", targetId, sessionId: page.tab.sessionId, reason: "tab_closed" });
        } else if (type === "activateTab") {
          await chromium.activatePage(targetId);
        } else {
          assert.fail(`Unknown extension command ${type}`);
        }
      }
      send({ type: "cdpResponse", id, result });
    } catch (error) {
      send({ type: "cdpResponse", id, error: { message: error.message } });
    }
  }

  function send(frame) {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(frame));
  }
}
