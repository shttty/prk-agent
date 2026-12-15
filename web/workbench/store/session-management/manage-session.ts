import { t } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import type { ManageSessionRequest } from "./session-management-types.ts";
import { sessionRequestCurrent } from "../selection/session-request-current.ts";
import { patchSession } from "../updates/patch-session.ts";
import { withPending } from "../updates/with-pending.ts";
import { postJson } from "../requests/post-json.ts";
import { setNotice } from "../notices/set-notice.ts";
import { setError } from "../notices/set-error.ts";
import { setBanner } from "../notices/set-banner.ts";
import { isOkReply } from "../../payloads/is-ok-reply.ts";

export async function manageSession(ctx: StoreContext, request: ManageSessionRequest): Promise<boolean> {
  const name = ctx.state.selectedSessionId;
  const sessionRow = name ? ctx.state.sessions.get(name) : null;
  if (!name || !sessionRow?.derivation || ctx.state.session.pending.has("sessionManaging")) return false;
  const isCurrent = sessionRequestCurrent(ctx);
  patchSession(ctx, { error: null, pending: withPending(ctx.state.session.pending, "sessionManaging", true) });
  try {
    const body = await postJson(`${ctx.apiRoot}/sessions/${encodeURIComponent(name)}/manage`, request);
    if (!isOkReply(body)) throw new Error(t("session.manage.unconfirmed"));
    if (isCurrent()) setNotice(ctx, t("session.manage.confirmed"), "notice");
    return true;
  } catch (error) {
    if (!isCurrent()) return false;
    setError(ctx, error instanceof Error ? error.message : t("session.manage.failed"));
    setBanner(ctx, t("session.manage.refresh"), "error");
    return false;
  } finally { if (isCurrent()) patchSession(ctx, { pending: withPending(ctx.state.session.pending, "sessionManaging", false) }); }
}
