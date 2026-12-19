import type { WebGatewayClient } from "../gateway-connection/client-types.ts";
import type { HttpOptions } from "../../config/http/http-options.ts";
import type { LimitsOptions } from "../../config/limits/limits-options.ts";
import type { ArtifactsOptions } from "../../config/artifacts/artifacts-options.ts";
import type { ServerResponse } from "node:http";
import { createServer } from "node:http";
import type { assembleBrowserBridge } from "../../browser-bridge/assemble-browser-bridge.ts";
import { createTerminalSockets } from "../terminal-sockets/assemble-terminal-sockets.ts";
import type { WebAuthState } from "../auth/auth-types.ts";
import type { UiReport } from "../workbench-routes/ui-telemetry-schema.ts";

export interface RequestContext {
  readonly gateway: WebGatewayClient;
  readonly http: HttpOptions;
  readonly limits: LimitsOptions;
  readonly artifacts: ArtifactsOptions;
  readonly gatewayRestart: { readonly unit: string; readonly timeoutMs: number };
  readonly home: string;
  readonly auth: WebAuthState;
  readonly telemetry: { enabled: boolean; reports: UiReport[] };
  readonly responses: Set<ServerResponse>;
}

export interface ListenerContext extends RequestContext {
  readonly browserBridge: ReturnType<typeof assembleBrowserBridge>;
  readonly server: ReturnType<typeof createServer>;
  readonly host: string;
  readonly port: number;
  readonly strictPort: boolean;
  readonly uiDir: string;
  readonly done: ReturnType<typeof Promise.withResolvers<void>>;
  boundPort: number;
  origin: string;
  authority: string;
  stopping: boolean;
  closing: Promise<void> | undefined;
  terminalSockets: ReturnType<typeof createTerminalSockets> | undefined;
}
