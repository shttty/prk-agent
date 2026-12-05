import { randomUUID } from "node:crypto";
import type { WebSocket } from "ws";
import type { BrowserBridgeState } from "../bridge-state.ts";
import { BRIDGE_LIMITS } from "../protocol/bridge-limits.ts";
import { parseExtensionFrame } from "../protocol/parse-extension-frame.ts";
import { applyExtensionMessage } from "./apply-extension-message.ts";
import type { BrowserConnection, BrowserRequests } from "./connection-state.ts";
import type { ExtensionOutbound } from "../protocol/outbound-types.ts";
import { removeBrowser } from "./remove-browser.ts";
import { requestBrowser } from "./request-browser.ts";
import { sendBrowserFrame } from "./send-browser-frame.ts";

export function acceptBrowser(state: BrowserBridgeState, socket: WebSocket, name: string): void {
  const id = randomUUID();
  const requests: BrowserRequests = { nextId: 1, pending: new Map() };
  const send = (frame: ExtensionOutbound) => sendBrowserFrame(socket, frame);
  const browser: BrowserConnection = {
    id, name, connectedAt: new Date().toISOString(), debugConsole: false, tabs: new Map(), requests,
    detachTarget: (targetId, sessionId) => applyExtensionMessage(browser, { type: "tabDetached", targetId, sessionId }),
    request: (command, tabSessionId) => requestBrowser(requests, send, command, tabSessionId),
    heartbeat: setInterval(() => sendControl({ type: "ping" }), BRIDGE_LIMITS.pingIntervalMs).unref(),
    liveness: setTimeout(() => disconnect("heartbeat expired"), BRIDGE_LIMITS.livenessTimeoutMs).unref(),
  };
  state.browsers.set(id, browser);
  console.info(`[${browser.connectedAt}] Browser bridge ${id} connected.`);
  socket.on("error", () => removeBrowser(state, browser, "socket failed"));
  socket.once("close", (code) => removeBrowser(state, browser, `disconnected (code ${code})`));
  socket.on("message", (data, binary) => {
    if (!state.browsers.has(id)) return;
    const message = binary ? undefined : parseExtensionFrame(data.toString());
    if (!message) {
      socket.close(1008, "Invalid browser bridge frame");
      removeBrowser(state, browser, "invalid frame");
      return;
    }
    browser.liveness.refresh();
    try { applyExtensionMessage(browser, message); }
    catch (error: unknown) {
      console.error(`[${new Date().toISOString()}] Browser bridge ${id} endpoint receive failed:`, error);
      disconnect("endpoint receive failed");
    }
  });
  if (state.attachEndpoint) {
    const attach = state.attachEndpoint;
    browser.attaching = Promise.resolve().then(() => attach(browser)).then((endpoint) => {
      if (state.browsers.has(id)) {
        browser.ready = endpoint;
        welcome(endpoint.cdpUrl, endpoint.wsUrl);
      }
      return endpoint;
    }, (error: unknown) => {
      console.error(`[${new Date().toISOString()}] Browser bridge ${id} endpoint start failed:`, error);
      disconnect("endpoint start failed");
      return undefined;
    });
  } else welcome("");

  function welcome(cdpUrl: string, wsUrl?: string): void {
    sendControl({ type: "welcome", browserId: id, name: browser.name, cdpUrl, wsUrl });
  }

  function sendControl(frame: ExtensionOutbound): void {
    try { send(frame); }
    catch { disconnect("control frame could not be sent"); }
  }

  function disconnect(reason: string): void {
    removeBrowser(state, browser, reason);
    socket.terminate();
  }
}
