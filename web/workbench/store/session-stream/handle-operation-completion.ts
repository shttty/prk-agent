import { operationError } from "../../payloads/operation-error.ts";
import { t } from "../../../i18n/assemble-i18n.ts";
import type { OperationCompletion, SessionHostEvent } from "../../../../src/gateway/wire/web-types.ts";
import type { StoreContext } from "../store-context-types.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { safeText } from "../../payloads/safe-text.ts";
import { mergeEntry } from "../updates/merge-entry.ts";
import { MAX_RECENT_OPERATIONS } from "../store-constants.ts";
import { patch } from "../updates/patch.ts";
import { restoreReturnedMessages } from "../drafts/restore-returned-messages.ts";
import { addActivity } from "../notices/add-activity.ts";
import { completionLabel } from "../../payloads/completion-label.ts";
import { persistCurrentSession } from "../drafts/persist-current-session.ts";
import { settleUnknownSend } from "../messages/settle-unknown-send.ts";

const STATUSES = ["completed", "failed", "cancelled", "unknown"] as const;

export function handleOperationCompletion(ctx: StoreContext, details: unknown, event: SessionHostEvent) {
  const raw = isRecord(details) ? details : {};
  const operationId = safeText(raw.operationId) || safeText(event.operationId);
  if (!operationId) return;
  const completion: OperationCompletion = {
    ...raw,
    operationId,
    status: STATUSES.find((status) => status === raw.status) ?? "unknown",
    requestIds: Array.isArray(raw.requestIds) ? raw.requestIds.filter((id): id is string => typeof id === "string") : [],
  };
  const operations = mergeEntry(ctx.state.session.operations, operationId, { accepted: true, completion });
  // Completion is authoritative even when its result is unknown; retire transport-only send feedback.
  const localMessages = new Map([...ctx.state.session.localMessages].filter(([id, entry]) => entry.status === "unknown"
    || (entry.operationId !== operationId && !completion.requestIds.includes(id))));
  let snapshot = ctx.state.session.snapshot;
  if (snapshot) {
    const recentOperations = [...(snapshot.recentOperations || []).filter((item) => item.operationId !== operationId), completion].slice(-MAX_RECENT_OPERATIONS);
    snapshot = { ...snapshot, recentOperations };
    // A terminal frame can retire its own operation, but only state_changed and the next snapshot know if the host is idle.
    if (snapshot.operation?.operationId === operationId) snapshot = { ...snapshot, operation: undefined, compacting: undefined };
  }
  const banner = ctx.state.session.banner?.operationId === operationId ? null : ctx.state.session.banner;
  patch(ctx, { session: { ...ctx.state.session, operations, localMessages, snapshot, banner, transcriptRevision: ctx.state.session.transcriptRevision + 1 } });
  restoreReturnedMessages(ctx, operationId, raw.returnedMessages, event.sessionId || snapshot?.sessionId);
  for (const requestIdValue of completion.requestIds) settleUnknownSend(ctx, requestIdValue, "accepted");
  addActivity(ctx, {
    title: t("stream.activity.completed", { status: completionLabel(completion.status) }),
    time: event.timestamp,
    meta: completion.error ? t("stream.activity.errorDetail", { operationId, error: operationError(completion.error) }) : `${operationId}`,
    tone: completion.status === "unknown" || completion.status === "failed" ? "error" : completion.status === "completed" ? "" : "notice",
  });
  persistCurrentSession(ctx);
}
