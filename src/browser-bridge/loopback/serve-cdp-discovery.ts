import type { IncomingMessage, ServerResponse } from "node:http";
import type { BridgeBrowser } from "../bridge-types.ts";
import { describeBrowserVersion } from "../cdp/describe-browser-version.ts";

export function serveCdpDiscovery(browser: BridgeBrowser, wsUrl: string, request: IncomingMessage, response: ServerResponse): void {
  if (request.headers.origin !== undefined) { response.writeHead(403).end(); return; }
  if (request.method !== "GET") { response.writeHead(405, { Allow: "GET" }).end(); return; }
  const path = request.url?.split("?", 1)[0]?.replace(/\/+$/, "");
  let body: unknown;
  switch (path) {
    case "/json/version": {
      const version = describeBrowserVersion(browser);
      body = { Browser: version.product, "Protocol-Version": version.protocolVersion, "User-Agent": version.userAgent, webSocketDebuggerUrl: wsUrl };
      break;
    }
    case "/json/list":
    case "/json":
      body = [...browser.tabs.values()].map((tab) => ({
        id: tab.targetId, type: "page", title: tab.title, url: tab.url, description: "",
      }));
      break;
    default: response.writeHead(404).end(); return;
  }
  response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }).end(JSON.stringify(body));
}
