import type { HostContext } from "../host/host-state.ts";
import type { ModelCatalogRefresh } from "./model-types.ts";
import { refreshModelCatalogs } from "./refresh-model-catalogs.ts";

/** The model menu's explicit refresh: joins any running refresh, then lists the catalog it left. */
export async function modelCatalogRefresh(ctx: HostContext): Promise<ModelCatalogRefresh> {
  const warnings = await refreshModelCatalogs(ctx, await ctx.methods.sharedModelRuntime());
  return { ...await ctx.methods.modelCatalog(), ...(warnings.length ? { refreshWarnings: warnings } : {}) };
}
