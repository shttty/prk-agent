import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocket, WebSocketServer } from "ws";
import type { BrowserEndpoint, BridgeBrowser } from "../bridge-types.ts";
import { assembleCdpSession } from "../cdp/assemble-cdp-session.ts";
import { parseCdpCommand } from "../cdp/parse-cdp-command.ts";
import { BRIDGE_LIMITS } from "../protocol/bridge-limits.ts";
import { serveCdpDiscovery } from "./serve-cdp-discovery.ts";

export async function attachLoopbackCdp(browser: BridgeBrowser): Promise<BrowserEndpoint> {
  const host = "127.0.0.1";
  const clients = new Set<ReturnType<typeof assembleCdpSession>>();
  const sockets = new WebSocketServer({ noServer: true, maxPayload: BRIDGE_LIMITS.payloadBytes });
  const server = createServer((request, response) => serveCdpDiscovery(browser, wsUrl, request, response));
  server.on("upgrade", (request, raw, head) => {
    const path = request.url?.split("?", 1)[0];
    const rejection = request.headers.origin !== undefined ? "403 Forbidden"
      : path === "/cdp" || path === "/devtools/browser" ? undefined : "404 Not Found";
    if (rejection) {
      raw.on("error", () => raw.destroy());
      raw.end(`HTTP/1.1 ${rejection}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`, () => raw.destroy());
      return;
    }
    sockets.handleUpgrade(request, raw, head, (socket) => {
      const client = assembleCdpSession(browser, (frame) => {
        if (socket.readyState !== WebSocket.OPEN) return;
        const text = JSON.stringify(frame);
        if (socket.bufferedAmount + Buffer.byteLength(text) > BRIDGE_LIMITS.payloadBytes) socket.terminate();
        else socket.send(text);
      });
      clients.add(client);
      socket.on("error", () => socket.terminate());
      socket.once("close", () => clients.delete(client));
      socket.on("message", (data, binary) => {
        const command = binary ? undefined : parseCdpCommand(data.toString());
        if (!command) { socket.close(1008, "Invalid CDP command"); return; }
        void client.dispatch(command);
      });
    });
  });

  await once(server.listen(0, host), "listening");
  const { port } = server.address() as AddressInfo;
  const cdpUrl = `http://${host}:${port}`;
  const wsUrl = `ws://${host}:${port}/cdp`;
  return {
    cdpUrl, wsUrl,
    receive(message) { for (const client of clients) client.receive(message); },
    async close() {
      const httpClosed = new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
      server.closeAllConnections();
      for (const socket of sockets.clients) socket.terminate();
      const wsClosed = new Promise<void>((resolve, reject) => {
        sockets.close((error) => error ? reject(error) : resolve());
      });
      await Promise.all([httpClosed, wsClosed]);
    },
  };
}
