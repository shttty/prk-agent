import type { ListenerContext } from "../listener-state.ts";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { HttpError } from "../../request/create-error.ts";
import { routePath } from "../../request/parse-request-url.ts";
import { validateBrowserRequest } from "../validate-browser-request.ts";
import { isAuthenticatedRequest } from "../../auth/is-authenticated-request.ts";
import { terminalSocketRoute } from "../../../workspace/http-routes/terminal-socket-route.ts";
import { decodeRouteIdentity } from "../../request/decode-route-identity.ts";
import { STATUS_CODES } from "node:http";
import { BROWSER_BRIDGE_WS } from "../../browser-bridge-routes/browser-bridge-paths.ts";

export function dispatchUpgrade(ctx: ListenerContext, request: IncomingMessage, socket: Duplex, head: Buffer): void {
    try {
      if (ctx.stopping) throw new HttpError(503, "Web service is shutting down.");
      validateBrowserRequest(ctx, request, true);
      if (ctx.auth.enabled && !isAuthenticatedRequest(ctx.auth, request)) throw new HttpError(401, "Authentication required.", "UNAUTHORIZED");
      const url = routePath(ctx.limits, request, ctx.origin);
      if (url.pathname === BROWSER_BRIDGE_WS && request.method === "GET") {
        if (ctx.browserBridge.full) throw new HttpError(503, "Too many connected browsers.");
        ctx.browserBridge.upgrade(request, socket, head, url.searchParams.get("name")!);
        return;
      }
      const route = request.method === "GET" ? terminalSocketRoute(url.pathname) : undefined;
      if (!route) throw new HttpError(404, "Endpoint not found.");
      const query = url.searchParams;
      const generation = query.get("generation");
      const keys = [...query.keys()];
      if (keys.some((key) => key !== "generation" && key !== "shell" && key !== "fallbackShell") || new Set(keys).size !== keys.length
        || (generation !== null && keys.length !== 1)) throw new HttpError(400, "Invalid terminal query.");
      if (generation !== null && (!generation || generation.length > ctx.limits.identityChars || /[\x00-\x1f\x7f]/u.test(generation))) throw new HttpError(400, "Invalid terminal generation.");
      ctx.terminalSockets!.upgrade(request, socket, head, decodeRouteIdentity(ctx.limits, route.sessionId), decodeRouteIdentity(ctx.limits, route.name), generation ?? undefined,
        { shell: query.get("shell") ?? undefined, fallbackShell: query.get("fallbackShell") ?? undefined });
    } catch (error: unknown) {
      const status = error instanceof HttpError ? error.status : 400;
      socket.end(`HTTP/1.1 ${status} ${STATUS_CODES[status] ?? "Error"}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    }
  }
