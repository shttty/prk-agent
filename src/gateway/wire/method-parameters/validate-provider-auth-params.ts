import type { LimitsOptions } from "../../../config/limits/limits-options.ts";
import { MAX_PROMPT_VALUE_CHARS } from "../../provider-auth/auth-constants.ts";
import { keys } from "../fields/has-only-fields.ts";
import { routingIdentifier } from "../fields/is-routing-identifier.ts";
import { invalid } from "./reject-invalid-request.ts";

function isAuthType(value: unknown): value is "oauth" | "api_key" {
  return value === "oauth" || value === "api_key";
}

function isPromptValue(value: unknown): value is string {
  return typeof value === "string" && value.length <= MAX_PROMPT_VALUE_CHARS && !value.includes("\0");
}

export function validateProviderAuthParams({ method }: { method: string }, p: Record<string, unknown>, limits: LimitsOptions): boolean {
  if (method === "providerAuthList") {
    if (!keys(p, [])) return invalid();
  } else if (method === "providerAuthLoginStart") {
    if (!keys(p, ["providerId", "type"]) || !routingIdentifier(p.providerId, limits) || !isAuthType(p.type)) return invalid();
  } else if (method === "providerAuthLoginGet" || method === "providerAuthLoginCancel") {
    if (!keys(p, ["loginId"]) || !routingIdentifier(p.loginId, limits)) return invalid();
  } else if (method === "providerAuthLoginRespond") {
    if (!keys(p, ["loginId", "promptId", "value"])
      || !routingIdentifier(p.loginId, limits)
      || !routingIdentifier(p.promptId, limits)
      || !isPromptValue(p.value)) return invalid();
  } else if (method === "providerAuthLogout") {
    if (!keys(p, ["providerId"]) || !routingIdentifier(p.providerId, limits)) return invalid();
  } else return false;
  return true;
}
