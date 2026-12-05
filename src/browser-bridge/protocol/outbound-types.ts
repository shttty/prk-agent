export type ExtensionRequest =
  | { type: "cdpCommand"; sessionId: string; method: string; params?: Record<string, unknown> }
  | { type: "createTab"; url?: string }
  | { type: "closeTab"; targetId: string }
  | { type: "activateTab"; targetId: string };

export type ExtensionOutbound =
  | { type: "welcome"; browserId: string; name: string; cdpUrl: string; wsUrl?: string }
  | (ExtensionRequest & { id: number })
  | { type: "ping" };
