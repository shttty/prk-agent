import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer } from "ws";
import type { BrowserBridgeState } from "./bridge-state.ts";
import type { AttachBrowserEndpoint } from "./bridge-types.ts";
import { acceptBrowser } from "./connection/accept-browser.ts";
import { removeBrowser } from "./connection/remove-browser.ts";
import { BRIDGE_LIMITS } from "./protocol/bridge-limits.ts";

export function assembleBrowserBridge(attachEndpoint?: AttachBrowserEndpoint) {
  const server = new WebSocketServer({ noServer: true, maxPayload: BRIDGE_LIMITS.payloadBytes });
  const state: BrowserBridgeState = { browsers: new Map(), retiring: new Set(), attachEndpoint };
  return {
    get full(): boolean { return server.clients.size >= BRIDGE_LIMITS.browsers; },
    upgrade(request: IncomingMessage, socket: Duplex, head: Buffer, name: string): void {
      server.handleUpgrade(request, socket, head, (client) => acceptBrowser(state, client, name));
    },
    list() {
      return [...state.browsers.values()].map(({ id, name, connectedAt, debugConsole, tabs, ready }) => ({
        id, name, connectedAt, debugConsole, tabs: [...tabs.values()],
        ...(ready ? { cdpUrl: ready.cdpUrl, wsUrl: ready.wsUrl } : {}),
      }));
    },
    async close(): Promise<void> {
      for (const browser of state.browsers.values()) removeBrowser(state, browser, "listener stopped");
      for (const socket of server.clients) socket.terminate();
      const serverClosed = new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
      const outcomes = await Promise.allSettled([serverClosed, ...state.retiring]);
      const errors = outcomes.flatMap((outcome) => outcome.status === "rejected" ? [outcome.reason] : []);
      if (errors.length) throw new AggregateError(errors, "Browser bridge shutdown failed.");
    },
  };
}
