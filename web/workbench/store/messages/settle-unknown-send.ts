import { awaitingSendStatus } from "./awaiting-send-status.ts";
import type { StoreContext } from "../store-context-types.ts";
import { t } from "../../../i18n/assemble-i18n.ts";
import type { SendStatus } from "./message-types.ts";
import { patch } from "../updates/patch.ts";
import { addActivity } from "../notices/add-activity.ts";
import { setNotice } from "../notices/set-notice.ts";
import { persistCurrentSession } from "../drafts/persist-current-session.ts";
import { markLocalSendFailed } from "./mark-local-send-failed.ts";

/** Apply the Gateway's answer without touching an ordinary message's composer draft. */
export function settleUnknownSend(ctx: StoreContext, requestId: string, status: SendStatus, operationId?: string) {
  const entry = ctx.state.session.localMessages.get(requestId);
  if (!entry || !awaitingSendStatus(entry)) return;
  if (status === "starting" || status === "compacting") {
    if (entry.status !== status) patch(ctx, { session: { ...ctx.state.session, localMessages: new Map(ctx.state.session.localMessages).set(requestId, { ...entry, status, error: undefined }), transcriptRevision: ctx.state.session.transcriptRevision + 1 } });
    return;
  }
  if (status === "refused") {
    const reason = t("send.failure.failed");
    markLocalSendFailed(ctx, requestId, reason);
    if (!entry.optimistic) setNotice(ctx, reason, "warning");
  } else {
    const localMessages = new Map(ctx.state.session.localMessages);
    if (status === "unknown") {
      localMessages.set(requestId, { ...entry, status: "unknown", unconfirmable: true, error: entry.error ?? t("send.failure.failed") });
    } else if (status === "accepted" && operationId && entry.optimistic) {
      localMessages.set(requestId, { ...entry, status: "accepted", operationId, error: undefined, unconfirmable: undefined });
    } else {
      localMessages.delete(requestId);
    }
    const clearedCommand = status !== "unknown" && !entry.optimistic && ctx.state.draft === entry.text;
    patch(ctx, {
      ...(clearedCommand ? { draft: "", attachments: [], references: [] } : {}),
      session: { ...ctx.state.session, localMessages, transcriptRevision: ctx.state.session.transcriptRevision + 1 },
    });
  }
  if (status !== "unknown") addActivity(ctx, { title: status === "refused" ? t("send.activity.undelivered") : t("send.activity.delivered"), time: new Date().toISOString(), meta: requestId, tone: status === "refused" ? "notice" : "" });
  persistCurrentSession(ctx);
}
