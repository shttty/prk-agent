import { readModelsDocument } from "../models/read-models-document.ts";
import { FETCH_APIS } from "../models/provider-proxy/read-provider-proxies.ts";
import { projectProviderSource } from "./project-provider-source.ts";
import type { HostContext } from "../host/host-state.ts";
import type { ProviderAuthEntry, ProviderAuthList, ProviderAuthType } from "./auth-types.ts";
import { LOGOUT_TIMEOUT_MS } from "./auth-constants.ts";
import { pruneFlows } from "./prune-flows.ts";

export async function providerAuthList(ctx: HostContext): Promise<ProviderAuthList> {
  pruneFlows(ctx.providerAuth);
  const runtime = await ctx.methods.sharedModelRuntime();
  const stored = await runtime.listCredentials({ signal: AbortSignal.timeout(LOGOUT_TIMEOUT_MS) });
  const storedByProvider = new Map<string, ProviderAuthType>(stored.map((item) => [item.providerId, item.type]));
  const document = readModelsDocument(ctx.host.paths.agentDir);
  const entries: ProviderAuthEntry[] = [];
  const seen = new Set<string>();

  for (const provider of runtime.getProviders()) {
    const storedType = storedByProvider.get(provider.id);
    const custom = projectProviderSource(ctx, document, provider.id);
    const hasOAuth = provider.auth.oauth !== undefined;
    const hasApiKey = provider.auth.apiKey?.login !== undefined;
    const status = runtime.getProviderAuthStatus(provider.id);
    if (!status.configured && !hasOAuth && !hasApiKey && storedType === undefined && !custom) continue;
    seen.add(provider.id);
    const activeType: ProviderAuthType | undefined = status.configured
      ? (runtime.isUsingOAuth(provider.id) || (status.source === "stored" && storedType === "oauth") ? "oauth" : "api_key")
      : undefined;
    const activeLoginId = ctx.providerAuth.activeByProvider.get(provider.id);
    entries.push({
      custom,
      id: provider.id,
      name: provider.name || provider.id,
      configured: status.configured,
      ...(activeType === undefined ? {} : { activeType }),
      ...(status.source === undefined ? {} : { source: status.source }),
      ...(status.label === undefined ? {} : { sourceLabel: status.label }),
      ...(storedType === undefined ? {} : { storedType }),
      canLogout: storedType !== undefined && !custom?.keyProtected,
      methods: {
        ...(provider.auth.oauth ? {
          oauth: {
            name: provider.auth.oauth.name,
            ...(provider.auth.oauth.loginLabel === undefined ? {} : { loginLabel: provider.auth.oauth.loginLabel }),
            ...(provider.auth.oauth.isSubscription === undefined ? {} : { isSubscription: provider.auth.oauth.isSubscription }),
          },
        } : {}),
        ...(provider.auth.apiKey?.login ? { apiKey: { name: provider.auth.apiKey.name } } : {}),
      },
      ...(activeLoginId === undefined ? {} : { activeLoginId }),
    });
  }

  for (const [providerId, storedType] of storedByProvider) {
    if (seen.has(providerId)) continue;
    const activeLoginId = ctx.providerAuth.activeByProvider.get(providerId);
    entries.push({
      id: providerId,
      name: providerId,
      configured: true,
      activeType: storedType,
      source: "stored",
      storedType,
      canLogout: true,
      methods: {},
      ...(activeLoginId === undefined ? {} : { activeLoginId }),
    });
  }

  entries.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return { providers: entries, sourceApis: [...FETCH_APIS] };
}
