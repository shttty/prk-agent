import { AUTH_COOKIE_MAX_AGE_SECONDS, AUTH_COOKIE_NAME } from "./auth-constants.ts";

export interface FormatAuthCookieOptions {
  readonly persistent: boolean;
  readonly secure: boolean;
  readonly clear?: boolean;
}

export function formatAuthCookie(value: string, options: FormatAuthCookieOptions): string {
  const parts = [`${AUTH_COOKIE_NAME}=${options.clear ? "" : value}`, "Path=/", "HttpOnly", "SameSite=Lax"];
  if (options.clear) parts.push("Max-Age=0");
  else if (options.persistent) parts.push(`Max-Age=${AUTH_COOKIE_MAX_AGE_SECONDS}`);
  if (options.secure) parts.push("Secure");
  return parts.join("; ");
}
