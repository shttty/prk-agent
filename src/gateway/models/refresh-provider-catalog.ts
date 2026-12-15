import type { ModelRuntime } from "@earendil-works/pi-coding-agent";
import type { HostContext } from "../host/host-state.ts";

/** Full catalog requests coalesce with each other, not with a single-provider refresh. */
export async function refreshProviderCatalog(ctx: HostContext, runtime: ModelRuntime, providerId: string, allowNetwork: boolean, signal: AbortSignal) {
  while (ctx.models.catalogRefreshInFlight || ctx.models.providerRefresh) await (ctx.models.catalogRefreshInFlight ?? ctx.models.providerRefresh);
  signal.throwIfAborted();
  const pending = runtime.refresh({ providers: [providerId], allowNetwork, signal });
  ctx.models.providerRefresh = pending.then(() => undefined, () => undefined);
  try {
    const result = await pending;
    const error = result.errors.get(providerId);
    if (error) throw error;
    if (result.aborted) throw new Error("PROVIDER_REFRESH_ABORTED");
  } finally { ctx.models.providerRefresh = undefined; }
}
