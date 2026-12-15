import { Agent, ProxyAgent, Headers, fetch } from "undici";
import type { HostContext } from "../../host/host-state.ts";
import { CATALOG_REFRESH_TIMEOUT_MS } from "../../provider-auth/auth-constants.ts";
import { fieldText } from "../../wire/fields/is-field-text.ts";
import { object } from "../../wire/is-record.ts";
import { readProviderProxies } from "../provider-proxy/read-provider-proxies.ts";
import type { ProviderModelsDiscovery } from "./provider-model-types.ts";
import { openModelSource } from "./open-model-source.ts";

export async function providerModelsDiscover(ctx: HostContext, providerId: string): Promise<ProviderModelsDiscovery> {
  const { runtime, source, discoverable } = await openModelSource(ctx, providerId);
  if (!discoverable || !source.baseUrl) return { code: "unavailable" };
  let dispatcher: Agent | ProxyAgent | undefined;
  try {
    const url = new URL(source.baseUrl);
    url.pathname = url.pathname.replace(/\/+$/, "") + "/models";
    const signal = AbortSignal.any([ctx.lifecycle.extensionLifetime.signal, AbortSignal.timeout(CATALOG_REFRESH_TIMEOUT_MS)]);
    const { auth } = await runtime.getAuth(providerId, { signal }) ?? {};
    const headers = new Headers();
    if (auth?.apiKey) headers.set("Authorization", `Bearer ${auth.apiKey}`);
    for (const [name, value] of Object.entries(auth?.headers ?? {})) {
      if (value === null) headers.delete(name); else headers.set(name, value);
    }
    const proxy = readProviderProxies({ providers: { [providerId]: { proxy: source.proxy } } }).providers.get(providerId);
    dispatcher = proxy === "direct" ? new Agent() : proxy ? new ProxyAgent(proxy.href) : undefined;
    const response = await fetch(url, { headers, signal, dispatcher, redirect: "error" });
    if (!response.ok) { await response.body?.cancel(); return { code: "unavailable" }; }
    const body = await response.json();
    if (!object(body) || !Array.isArray(body.data)) return { code: "unavailable" };
    const ids = new Set<string>();
    for (const entry of body.data) {
      if (!object(entry) || !fieldText(entry.id, ctx.host.config.limits.modelChars)) return { code: "unavailable" };
      ids.add(entry.id);
    }
    return { ids: [...ids] };
  } catch {
    // Network errors and upstream bodies can contain credentials.
    return { code: "unavailable" };
  } finally {
    await dispatcher?.close();
  }
}
