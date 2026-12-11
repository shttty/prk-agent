import type { WebGatewayClient } from "../gateway-connection/client-types.ts";
import { DEFAULT_HTTP_OPTIONS } from "../../config/http/http-options.ts";
import { resolvePrkHome } from "../../config/home/resolve-prk-home.ts";
import { resolveAuthState } from "../auth/resolve-auth-state.ts";
import type { WebServerOptions } from "./listener-types.ts";
import type { WebServer } from "./listener-types.ts";
import { assembleListener } from "./assemble-listener.ts";
import { openListener } from "./lifecycle/open-listener.ts";
import { closeListener } from "./lifecycle/close-listener.ts";

export async function startWebServer(gateway: WebGatewayClient, options: WebServerOptions = {}): Promise<WebServer> {
  const http = options.http ?? DEFAULT_HTTP_OPTIONS;
  const home = resolvePrkHome(options.home);
  const auth = await resolveAuthState(home, http.auth);
  const ctx = assembleListener(gateway, { ...options, home, http }, auth);
  await openListener(ctx);
  return { url: ctx.origin, port: ctx.boundPort, auth: ctx.auth, close: () => closeListener(ctx), closed: ctx.done.promise };
}
