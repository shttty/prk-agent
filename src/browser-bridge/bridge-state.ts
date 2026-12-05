import type { AttachBrowserEndpoint } from "./bridge-types.ts";
import type { BrowserConnection } from "./connection/connection-state.ts";

export interface BrowserBridgeState {
  readonly browsers: Map<string, BrowserConnection>;
  readonly retiring: Set<Promise<void>>;
  readonly attachEndpoint?: AttachBrowserEndpoint;
}
