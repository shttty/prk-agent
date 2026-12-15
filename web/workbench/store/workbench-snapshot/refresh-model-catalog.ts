import { t } from "../../../i18n/assemble-i18n.ts";
import type { ModelCatalogRefresh } from "../../../../src/gateway/wire/web-types.ts";
import type { StoreContext } from "../store-context-types.ts";
import { patch } from "../updates/patch.ts";
import { postJson } from "../requests/post-json.ts";
import { isRecord } from "../../payloads/is-record.ts";

/** Refreshes provider catalogs through the Gateway; resolves to the providers that kept their stored catalogs. */
export async function refreshModelCatalog(ctx: StoreContext): Promise<readonly string[]> {
  const reply = await postJson(`${ctx.apiRoot}/models/refresh`, {});
  if (!isRecord(reply) || !Array.isArray(reply.models)) throw new Error(t("workbench.snapshot.invalidRefresh"));
  // External input boundary: the Gateway builds the catalog; its models list was checked above, the rest is taken as sent.
  const { refreshWarnings = [], ...catalog } = reply as unknown as ModelCatalogRefresh;
  patch(ctx, { modelCatalog: { value: catalog, loading: false, error: null } });
  return refreshWarnings;
}
