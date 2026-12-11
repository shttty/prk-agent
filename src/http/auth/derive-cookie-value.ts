import { createHmac } from "node:crypto";
import { AUTH_COOKIE_DOMAIN } from "./auth-constants.ts";

export function deriveCookieValue(token: string): string {
  return createHmac("sha256", token).update(AUTH_COOKIE_DOMAIN).digest("hex");
}
