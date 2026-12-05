import type { BridgeTabInfo, ExtensionInbound } from "./protocol/inbound-schema.ts";
import type { ExtensionRequest } from "./protocol/outbound-types.ts";

export type { BridgeTabInfo, ExtensionInbound } from "./protocol/inbound-schema.ts";
export type { ExtensionOutbound, ExtensionRequest } from "./protocol/outbound-types.ts";

export interface BrowserEndpoint {
  cdpUrl: string;
  wsUrl: string;
  receive(message: ExtensionInbound): void;
  close(): void | Promise<void>;
}

export interface BridgeBrowser {
  readonly id: string;
  readonly connectedAt: string;
  readonly name: string;
  readonly userAgent?: string;
  readonly debugConsole: boolean;
  readonly tabs: ReadonlyMap<string, BridgeTabInfo>;
  detachTarget(targetId: string, sessionId: string): void;
  request(command: ExtensionRequest, tabSessionId?: string): Promise<unknown>;
}

export type AttachBrowserEndpoint = (browser: BridgeBrowser) => BrowserEndpoint | Promise<BrowserEndpoint>;
