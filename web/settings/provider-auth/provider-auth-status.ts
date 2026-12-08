import type { ProviderAuthEntry } from "../../../src/gateway/wire/web-types.ts";

/**
 * One line saying where a provider's credential comes from, without any of its value: a login saved by Pi, an
 * environment variable, models.json, or nothing yet. `state` is the machine-readable form for `data-auth-state`.
 */
export function providerAuthStatus(entry: ProviderAuthEntry): { state: string; text: string } {
  if (!entry.configured) return { state: "none", text: "未登录" };
  const label = entry.sourceLabel ? `（${entry.sourceLabel}）` : "";
  switch (entry.source) {
    case "environment": return { state: "environment", text: `环境变量${label}` };
    case "models_json_key":
    case "models_json_command": return { state: "models_json", text: "models.json" };
    case "runtime": return { state: "runtime", text: `运行时提供${label}` };
    case "fallback": return { state: "fallback", text: `备用凭据${label}` };
    default: return entry.activeType === "oauth" ? { state: "oauth", text: "已登录 OAuth" } : { state: "api_key", text: "已配置 API Key" };
  }
}
