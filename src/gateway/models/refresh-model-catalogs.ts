import type { HostContext } from "../host/host-state.ts";
import type { SessionRuntimeDependencies } from "../../sessions/runtime/runtime-types.ts";
import { publishCollectionEvent } from "../collection-events/publish-collection-event.ts";
import { CATALOG_REFRESH_TIMEOUT_MS } from "../provider-auth/auth-constants.ts";

type ModelRuntime = SessionRuntimeDependencies["modelRuntime"];

/**
 * Like Pi's interactive startup: refresh every provider catalog in the background while the
 * stored catalogs serve requests. Network use follows Pi (`PI_OFFLINE` keeps it local).
 */
export async function refreshModelCatalogs(ctx: HostContext, runtime: ModelRuntime): Promise<void> {
  const before = catalogText(runtime);
  const signal = AbortSignal.any([ctx.lifecycle.extensionLifetime.signal, AbortSignal.timeout(CATALOG_REFRESH_TIMEOUT_MS)]);
  let result;
  try { result = await runtime.refresh({ signal }); }
  catch (error) {
    log(`Model catalog refresh failed: ${describe(error)}`);
    return;
  }
  for (const [providerId, error] of result.errors) log(`Model catalog refresh failed for ${providerId}: ${describe(error)}`);
  if (result.aborted && !ctx.lifecycle.closing) log(`Model catalog refresh stopped after ${CATALOG_REFRESH_TIMEOUT_MS} ms; unfinished providers keep their stored catalogs.`);
  if (ctx.lifecycle.closing || catalogText(runtime) === before) return;
  log("Model catalog refreshed; published model_catalog_changed.");
  publishCollectionEvent(ctx, { type: "model_catalog_changed", timestamp: new Date().toISOString(), details: {} });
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
