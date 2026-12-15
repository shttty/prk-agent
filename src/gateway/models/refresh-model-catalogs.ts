import type { HostContext } from "../host/host-state.ts";
import type { SessionRuntimeDependencies } from "../../sessions/runtime/runtime-types.ts";
import { publishCollectionEvent } from "../collection-events/publish-collection-event.ts";
import { CATALOG_REFRESH_TIMEOUT_MS } from "../provider-auth/auth-constants.ts";

type ModelRuntime = SessionRuntimeDependencies["modelRuntime"];

/**
 * Like Pi's interactive startup: refresh every provider catalog while the stored catalogs serve requests.
 * Network use follows Pi (`PI_OFFLINE` keeps it local). Concurrent callers share one refresh: a second
 * one would restart each provider's refresh and drop the first one's results. Resolves to the
 * non-fatal problems of that refresh, one line each.
 */
export function refreshModelCatalogs(ctx: HostContext, runtime: ModelRuntime): Promise<readonly string[]> {
  if (ctx.models.providerRefresh) return ctx.models.providerRefresh.then(() => refreshModelCatalogs(ctx, runtime));
  return ctx.models.catalogRefreshInFlight ??= refresh(ctx, runtime).finally(() => { ctx.models.catalogRefreshInFlight = undefined; });
}

async function refresh(ctx: HostContext, runtime: ModelRuntime): Promise<readonly string[]> {
  const before = catalogText(runtime);
  const signal = AbortSignal.any([ctx.lifecycle.extensionLifetime.signal, AbortSignal.timeout(CATALOG_REFRESH_TIMEOUT_MS)]);
  const warnings: string[] = [];
  try {
    const result = await runtime.refresh({ signal });
    for (const [providerId, error] of result.errors) warnings.push(`${providerId}: ${describe(error)}`);
    if (result.aborted && !ctx.lifecycle.closing) warnings.push(`Model catalog refresh stopped after ${CATALOG_REFRESH_TIMEOUT_MS} ms; unfinished providers keep their stored catalogs.`);
  } catch (error) {
    warnings.push(`Model catalog refresh failed: ${describe(error)}`);
  }
  for (const warning of warnings) log(`Model catalog refresh: ${warning}`);
  if (ctx.lifecycle.closing || catalogText(runtime) === before) return warnings;
  log("Model catalog refreshed; published model_catalog_changed.");
  publishCollectionEvent(ctx, { type: "model_catalog_changed", timestamp: new Date().toISOString(), details: {} });
  return warnings;
}

function catalogText(runtime: ModelRuntime): string {
  return JSON.stringify(runtime.getAllModels());
}

/** Provider errors wrap the provider's own failure; both messages, never credentials. */
function describe(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  return error.cause instanceof Error && error.cause.message !== error.message ? `${error.message}: ${error.cause.message}` : error.message;
}

function log(message: string): void {
  console.error(`[${new Date().toISOString()}] ${message}`);
}
