import type { IncomingMessage, ServerResponse } from "node:http";
import type { ListenerContext } from "../listener/listener-state.ts";
import { HttpError } from "../request/create-error.ts";
import { API_HEADERS } from "../request/response-constants.ts";
import { isAssetPath } from "../static-ui/is-asset-path.ts";
import { LOGIN_PAGE_CSP } from "./auth-constants.ts";
import { equalSecret } from "./equal-secret.ts";
import { formatAuthCookie } from "./format-auth-cookie.ts";
import { isAuthenticatedRequest } from "./is-authenticated-request.ts";
import { isSecureRequest } from "./is-secure-request.ts";
import { renderLoginPage } from "./render-login-page.ts";

/** Handles `?token=` login redirect and unauthenticated page/asset gating. Returns true when response was sent. */
export function handlePageAuth(ctx: ListenerContext, request: IncomingMessage, response: ServerResponse, url: URL): boolean {
  if (!ctx.auth.enabled) return false;
  if (url.searchParams.has("token")) {
    const tokens = url.searchParams.getAll("token");
    const candidate = tokens[0];
    if (tokens.length === 1 && candidate !== undefined && equalSecret(candidate, ctx.auth.token)) {
      const target = new URL(url.href);
      target.searchParams.delete("token");
      const location = `${target.pathname.replace(/^\/+/, "/")}${target.search}`;
      response.writeHead(302, {
        Location: location,
        "Set-Cookie": formatAuthCookie(ctx.auth.cookieValue, { persistent: ctx.auth.persistentCookie, secure: isSecureRequest(request) }),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      });
      response.end();
      return true;
    }
    sendLoginHtml(request, response, 401, true);
    return true;
  }
  if (isAuthenticatedRequest(ctx.auth, request)) return false;
  const fetchDest = request.headers["sec-fetch-dest"];
  const subresource = (typeof fetchDest === "string" && fetchDest.length > 0 && fetchDest !== "document") || isAssetPath(url.pathname);
  if (subresource) {
    for (const [key, value] of Object.entries(API_HEADERS)) response.setHeader(key, value);
    response.setHeader("WWW-Authenticate", 'Bearer realm="prk"');
    throw new HttpError(401, "Authentication required.", "UNAUTHORIZED");
  }
  sendLoginHtml(request, response, 200, false);
  return true;
}

function sendLoginHtml(request: IncomingMessage, response: ServerResponse, status: number, invalidToken: boolean): void {
  const html = Buffer.from(renderLoginPage({ invalidToken }), "utf8");
  response.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": html.length,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": LOGIN_PAGE_CSP,
    "X-Frame-Options": "DENY",
  });
  response.end(request.method === "HEAD" ? undefined : html);
}
