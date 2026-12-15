import type { LimitsOptions } from "../../config/limits/limits-options.ts";
import { routingIdentifier } from "../../gateway/wire/fields/is-routing-identifier.ts";
import { decodeRouteIdentity } from "../request/decode-route-identity.ts";

export type ProviderAuthRoute =
  | { readonly action: "save" }
  | { readonly action: "list" }
  | { readonly action: "loginStart" }
  | { readonly action: "loginGet"; readonly loginId: string }
  | { readonly action: "loginRespond"; readonly loginId: string }
  | { readonly action: "loginCancel"; readonly loginId: string }
  | { readonly action: "logout" };

const BASE = "/api/settings/provider-auth";
const LOGIN_PREFIX = `${BASE}/login/`;

export function parseProviderAuthRoute(limits: LimitsOptions, path: string): ProviderAuthRoute | undefined {
  if (path === "/api/settings/provider-sources") return { action: "save" };
  if (path === BASE) return { action: "list" };
  if (path === `${BASE}/login`) return { action: "loginStart" };
  if (path === `${BASE}/logout`) return { action: "logout" };
  if (!path.startsWith(LOGIN_PREFIX)) return undefined;
  const rest = path.slice(LOGIN_PREFIX.length);
  const parts = rest.split("/");
  if (parts.length === 1) {
    const loginId = decodeRouteIdentity(limits, parts[0] ?? "");
    return routingIdentifier(loginId, limits) ? { action: "loginGet", loginId } : undefined;
  }
  if (parts.length === 2 && (parts[1] === "respond" || parts[1] === "cancel")) {
    const loginId = decodeRouteIdentity(limits, parts[0] ?? "");
    if (!routingIdentifier(loginId, limits)) return undefined;
    return { action: parts[1] === "respond" ? "loginRespond" : "loginCancel", loginId };
  }
  return undefined;
}
