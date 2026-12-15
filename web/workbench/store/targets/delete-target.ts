import { t } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import { mutateWorkbench } from "../workbench-snapshot/mutate-workbench.ts";
import { requestJson } from "../requests/request-json.ts";

export async function deleteTarget(ctx: StoreContext, id: string): Promise<boolean> {
  if (!id || ctx.state.pending.has("targetMutating")) return false;
  return mutateWorkbench(ctx, "targetMutating", () => requestJson(`${ctx.apiRoot}/targets/${encodeURIComponent(id)}`, { method: "DELETE", body: JSON.stringify({ confirm: true }) }), t("targets.remove.deleted"),
    t("targets.remove.failed"), t("targets.remove.unconfirmed"));
}
