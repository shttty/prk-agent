import { t } from "../../../i18n/assemble-i18n.ts";
import type { EditableExecutionTarget } from "../../../../src/gateway/wire/web-types.ts";
import type { StoreContext } from "../store-context-types.ts";
import { mutateWorkbench } from "../workbench-snapshot/mutate-workbench.ts";
import { requestJson } from "../requests/request-json.ts";
import { postJson } from "../requests/post-json.ts";

/** Saves an instance: true when confirmed, otherwise the refusal (with its `code`/`details`) or false. */
export async function saveTarget(ctx: StoreContext, target: Partial<EditableExecutionTarget>, existingName: string | null = null): Promise<boolean | Error> {
  const outcome: { failure?: Error } = {};
  const request = () => (existingName
    ? requestJson(`${ctx.apiRoot}/targets/${encodeURIComponent(existingName)}`, { method: "PATCH", body: JSON.stringify({ target }) })
    : postJson(`${ctx.apiRoot}/targets`, { target })).catch((error: unknown) => { if (error instanceof Error) outcome.failure = error; throw error; });
  const saved = await mutateWorkbench(ctx, "targetMutating", request, existingName ? t("targets.save.saved") : t("targets.save.added"), t("targets.save.failed"), t("targets.save.unconfirmed"));
  return saved || outcome.failure || false;
}
