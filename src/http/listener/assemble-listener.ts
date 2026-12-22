import type { WebGatewayClient } from "../gateway-connection/client-types.ts";
import type { WebServerOptions } from "./listener-types.ts";
import type { ListenerContext } from "./listener-state.ts";
import { DEFAULT_HTTP_OPTIONS } from "../../config/http/http-options.ts";
import { DEFAULT_LIMITS_OPTIONS } from "../../config/limits/limits-options.ts";
import { DEFAULT_ARTIFACTS_OPTIONS } from "../../config/artifacts/artifacts-options.ts";
import { DEFAULT_GATEWAY_OPTIONS } from "../../config/gateway/gateway-options.ts";
import { resolvePrkHome } from "../../config/home/resolve-prk-home.ts";
import { validateWebAddress } from "../request/validate-web-address.ts";
import type { ServerResponse } from "node:http";
import { createServer } from "node:http";
import { acceptRequest } from "./requests/accept-request.ts";
import { createTerminalSockets } from "../terminal-sockets/assemble-terminal-sockets.ts";
import { dispatchUpgrade } from "./requests/dispatch-upgrade.ts";
import { assembleBrowserBridge } from "../../browser-bridge/assemble-browser-bridge.ts";
import { attachLoopbackCdp } from "../../browser-bridge/loopback/attach-loopback-cdp.ts";
import type { WebAuthState } from "../auth/auth-types.ts";
import { defaultUiDir } from "../static-ui/default-ui-dir.ts";
import { assembleReplayStore } from "../replays/assemble-replay-store.ts";

export function assembleListener(gateway: WebGatewayClient, options: WebServerOptions, auth: WebAuthState): ListenerContext {
  const http = options.http ?? DEFAULT_HTTP_OPTIONS;
  const limits = options.limits ?? DEFAULT_LIMITS_OPTIONS;
  const artifacts = options.artifacts ?? DEFAULT_ARTIFACTS_OPTIONS;
  const gatewayRestart = options.gatewayRestart ?? { unit: DEFAULT_GATEWAY_OPTIONS.systemdUnit, timeoutMs: DEFAULT_GATEWAY_OPTIONS.restartTimeoutMs };
  const home = resolvePrkHome(options.home);
  const host = options.host ?? http.host;
  const port = options.port ?? http.port;
  const strictPort = options.strictPort ?? http.strictPort;
  const uiDir = options.uiDir ?? defaultUiDir();
  validateWebAddress(host, port);

  const responses = new Set<ServerResponse>();
  const server = createServer({ requestTimeout: 0, headersTimeout: http.headersTimeoutMs },
    (request, response) => acceptRequest(ctx, request, response));

  const done = Promise.withResolvers<void>();
  const ctx: ListenerContext = {
    gateway, http, limits, artifacts, gatewayRestart, home, auth, host, port, strictPort, uiDir, responses, server, done,
    replays: assembleReplayStore(home, server),
    boundPort: port, origin: "", authority: "", stopping: false, closing: undefined, terminalSockets: undefined,
    browserBridge: assembleBrowserBridge(attachLoopbackCdp),
  };
  void done.promise.catch(() => { });

  // Both terminal and browser bridge upgrades require the exact workbench Origin and authentication.
  const terminalSockets = createTerminalSockets(gateway, http, limits);
  ctx.terminalSockets = terminalSockets;
  server.on("upgrade", (request, socket, head) => dispatchUpgrade(ctx, request, socket, head));

  return ctx;
}
