import type { IncomingMessage } from "node:http";
import { AUTH_COOKIE_NAME } from "./auth-constants.ts";
import type { WebAuthState } from "./auth-types.ts";
import { equalSecret } from "./equal-secret.ts";

export function isAuthenticatedRequest(auth: WebAuthState, request: IncomingMessage): boolean {
  if (!auth.enabled) return true;
  if (hasValidCookie(request.headers.cookie, auth.cookieValue)) return true;
  return hasValidBearer(request.headers.authorization, auth.token);
}

function hasValidCookie(header: string | undefined, expected: string): boolean {
  if (!header) return false;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator <= 0) continue;
    const name = part.slice(0, separator).trim();
    if (name !== AUTH_COOKIE_NAME) continue;
    const value = part.slice(separator + 1).trim();
    if (value.length > 0 && equalSecret(value, expected)) return true;
  }
  return false;
}

function hasValidBearer(header: string | undefined, expected: string): boolean {
  if (!header) return false;
  const match = /^Bearer[ \t]+(.+)$/i.exec(header);
  const token = match?.[1]?.trim();
  return Boolean(token && equalSecret(token, expected));
}
