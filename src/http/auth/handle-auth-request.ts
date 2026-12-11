import type { IncomingMessage, ServerResponse } from "node:http";
import type { ListenerContext } from "../listener/listener-state.ts";
import { enforceBodyDeadline } from "../listener/requests/enforce-body-deadline.ts";
import { HttpError } from "../request/create-error.ts";
import { readJsonBody } from "../request/read-json-body.ts";
import { responseJson } from "../responses/write-json.ts";
import { AUTH_TOKEN_MAX_CHARS } from "./auth-constants.ts";
import { equalSecret } from "./equal-secret.ts";
import { formatAuthCookie } from "./format-auth-cookie.ts";
import { isSecureRequest } from "./is-secure-request.ts";

export async function handleAuthRequest(ctx: ListenerContext, request: IncomingMessage, response: ServerResponse, url: URL): Promise<boolean> {
  const path = url.pathname;
  if (path !== "/api/auth/login" && path !== "/api/auth/logout") return false;
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    throw new HttpError(405, "Request method is not supported.");
  }
  if (url.search.length > 0) throw new HttpError(400, "Unsupported query parameters for this endpoint.");
  enforceBodyDeadline(ctx.http, request, response);
  const body = await readJsonBody(ctx.http, request);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  const keys = Object.keys(body);
  const secure = isSecureRequest(request);
  if (path === "/api/auth/logout") {
    if (keys.length > 0) throw new HttpError(400, "Logout request body must be an empty object.");
    response.setHeader("Set-Cookie", formatAuthCookie("", { persistent: false, secure, clear: true }));
    responseJson(ctx.http, response, 200, { authenticated: false });
    return true;
  }
  const token = (body as Record<string, unknown>).token;
  if (keys.length !== 1 || keys[0] !== "token" || typeof token !== "string"
    || token.length === 0 || token.length > AUTH_TOKEN_MAX_CHARS || token.trim() !== token || /\p{Cc}/u.test(token)) {
    throw new HttpError(400, "Login requires a valid non-empty token string.");
  }
  if (!ctx.auth.enabled) {
    responseJson(ctx.http, response, 200, { authenticated: true, authEnabled: false });
    return true;
  }
  if (!equalSecret(token, ctx.auth.token)) {
    response.setHeader("WWW-Authenticate", 'Bearer realm="prk"');
    throw new HttpError(401, "Invalid authentication token.", "UNAUTHORIZED");
  }
  response.setHeader("Set-Cookie", formatAuthCookie(ctx.auth.cookieValue, { persistent: ctx.auth.persistentCookie, secure }));
  responseJson(ctx.http, response, 200, { authenticated: true, authEnabled: true });
  return true;
}
