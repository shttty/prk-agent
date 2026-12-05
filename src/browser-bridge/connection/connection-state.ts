import type { BridgeBrowser, BrowserEndpoint } from "../bridge-types.ts";

export interface PendingBrowserRequest {
  tabSessionId?: string;
  finish(error?: Error, result?: unknown): void;
}

export interface BrowserRequests {
  pending: Map<number, PendingBrowserRequest>;
  nextId: number;
}

export interface BrowserConnection extends BridgeBrowser {
  name: string;
  userAgent?: string;
  debugConsole: boolean;
  requests: BrowserRequests;
  ready?: BrowserEndpoint;
  attaching?: Promise<BrowserEndpoint | undefined>;
  heartbeat: ReturnType<typeof setInterval>;
  liveness: ReturnType<typeof setTimeout>;
}
