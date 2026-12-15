import { join } from "node:path";
import { readStoredCredential } from "@earendil-works/pi-coding-agent";
import type { HostContext } from "../host/host-state.ts";
import type { ModelsDocument } from "../models/models-document-types.ts";
import { customProvider } from "../models/custom-provider.ts";
import type { ProviderAuthEntry } from "./auth-types.ts";

export function projectProviderSource(ctx: HostContext, document: ModelsDocument, id: string): ProviderAuthEntry["custom"] {
  const config = customProvider(ctx, document, id);
  if (!config) return;
  const stored = readStoredCredential(id, join(ctx.host.paths.agentDir, "auth.json"));
  const keyProtected = config.apiKey !== undefined || !!stored && (stored.type !== "api_key" || !!stored.env || !stored.key || stored.key.startsWith("!") || stored.key.replace(/\$[!$]/gu, "").includes("$"));
  const url = config.baseUrl && URL.canParse(config.baseUrl) ? new URL(config.baseUrl) : undefined;
  return {
    api: config.api,
    ...(url && !url.username && !url.password && !url.search && !url.hash ? { baseUrl: config.baseUrl } : {}),
    proxy: config.proxy === undefined ? "default" : config.proxy === false ? "direct" : "custom",
    keyProtected,
  };
}
