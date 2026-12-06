import type { StoreContext } from "../store-context-types.ts";
import type { SendStatus } from "./message-types.ts";
import { querySendStatus } from "./query-send-status.ts";
import { settleUnknownSend } from "./settle-unknown-send.ts";
import { reconnect } from "../session-stream/reconnect.ts";

/** Ask once per in-flight requestId. Refused means the Gateway has withdrawn it and late admission is impossible. */
export function confirmUnknownSend(ctx: StoreContext, requestId: string): Promise<SendStatus | null> {
  const inFlight = ctx.sendChecks.get(requestId);
  if (inFlight) return inFlight;
  const sessionId = ctx.state.selectedSessionId;
  const entry = ctx.state.session.localMessages.get(requestId);
  if (!sessionId || entry?.status !== "unknown" || entry.unconfirmable || !entry.streamId) return Promise.resolve(null);
  const query = querySendStatus(ctx, sessionId, requestId, entry.streamId).then((result) => {
    if (!result) return null;
    if (!ctx.disposed && ctx.state.selectedSessionId === sessionId) {
      const awaiting = ctx.state.session.localMessages.get(requestId)?.status === "unknown";
      const completed = ctx.state.session.snapshot?.recentOperations?.some(({ requestIds }) => requestIds.includes(requestId));
      settleUnknownSend(ctx, requestId, result.status, completed ? undefined : result.operationId);
      if (awaiting && result.status === "accepted" && !completed && ctx.state.session.snapshot?.operation?.operationId !== result.operationId) {
        void reconnect(ctx, { force: true, reopenOpen: true, sessionOnly: true });
      }
    }
    return result.status;
  }).finally(() => ctx.sendChecks.delete(requestId));
  ctx.sendChecks.set(requestId, query);
  return query;
}
