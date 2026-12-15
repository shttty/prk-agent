import { t } from "../../i18n/assemble-i18n.ts";
import type { ProviderAuthEntry } from "../../../src/gateway/wire/web-types.ts";

/**
 * One line saying where a provider's credential comes from, without any of its value: a login saved by Pi, an
 * environment variable, models.json, or nothing yet. `state` is the machine-readable form for `data-auth-state`.
 */
export function providerAuthStatus(entry: ProviderAuthEntry): { state: string; text: string } {
  if (!entry.configured) return { state: "none", text: t("providerAuth.credential.none") };
  switch (entry.source) {
    case "environment": return { state: "environment", text: !entry.sourceLabel ? t("providerAuth.credential.environment") : t("providerAuth.credential.environmentNamed", { sourceLabel: entry.sourceLabel }) };
    case "models_json_key":
    case "models_json_command": return { state: "models_json", text: "models.json" };
    case "runtime": return { state: "runtime", text: !entry.sourceLabel ? t("providerAuth.credential.runtime") : t("providerAuth.credential.runtimeNamed", { sourceLabel: entry.sourceLabel }) };
    case "fallback": return { state: "fallback", text: !entry.sourceLabel ? t("providerAuth.credential.fallback") : t("providerAuth.credential.fallbackNamed", { sourceLabel: entry.sourceLabel }) };
    default: return entry.activeType === "oauth" ? { state: "oauth", text: t("providerAuth.credential.oauth") } : { state: "api_key", text: t("providerAuth.credential.apiKey") };
  }
}
