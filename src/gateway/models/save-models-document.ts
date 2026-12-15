import { realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { HostContext } from "../host/host-state.ts";
import type { ModelsDocument } from "./models-document-types.ts";
import { publishCollectionEvent } from "../collection-events/publish-collection-event.ts";
import { WireError } from "../wire/create-error.ts";
import { CATALOG_REFRESH_TIMEOUT_MS } from "../provider-auth/auth-constants.ts";
import { readProviderProxies } from "./provider-proxy/read-provider-proxies.ts";
import { refreshProviderCatalog } from "./refresh-provider-catalog.ts";

export async function saveModelsDocument(ctx: HostContext, providerId: string, document: ModelsDocument): Promise<{ refreshed: boolean }> {
  if (ctx.providerAuth.activeByProvider.has(providerId)) throw new WireError("CONFLICT", "LOGIN_ACTIVE");
  try { readProviderProxies(document); }
  catch { throw new WireError("INVALID_REQUEST", "PROXY_UNSUPPORTED"); }
  let path = join(ctx.host.paths.agentDir, "models.json");
  try { path = realpathSync(path); }
  catch (error) { if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error; }
  const temporary = `${path}.tmp`;
  try {
    writeFileSync(temporary, `${JSON.stringify(document, null, 2)}\n`, { mode: 0o600 });
    renameSync(temporary, path);
  } finally { rmSync(temporary, { force: true }); }
  let refreshed = false;
  try {
    const runtime = await ctx.methods.sharedModelRuntime();
    const signal = AbortSignal.timeout(CATALOG_REFRESH_TIMEOUT_MS);
    await refreshProviderCatalog(ctx, runtime, providerId, false, signal);
    refreshed = !runtime.getError() && !!runtime.getProvider(providerId);
  } catch { /* Report the committed file separately from the failed refresh. */ }
  const timestamp = new Date().toISOString();
  console.info(`[${timestamp}] models.json saved: ${providerId}; refreshed=${refreshed}`);
  publishCollectionEvent(ctx, { type: "model_catalog_changed", timestamp, details: {} });
  return { refreshed };
}
