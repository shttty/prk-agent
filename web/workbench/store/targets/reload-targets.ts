import { t } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import { mutateWorkbench } from "../workbench-snapshot/mutate-workbench.ts";
import { postJson } from "../requests/post-json.ts";

export async function reloadTargets(ctx: StoreContext): Promise<boolean> {
  if (ctx.state.pending.has("reloadingTargets") || ctx.state.pending.has("targetMutating")) return false;
  return mutateWorkbench(ctx, "reloadingTargets", () => postJson(`${ctx.apiRoot}/targets/reload`, {}), t("targets.reload.refreshed"),
    t("targets.reload.failed"), t("targets.reload.unconfirmed"));
}
