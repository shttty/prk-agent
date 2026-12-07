import type { OperationCompletionObserver } from "../../host/host-types.ts";
import type { DerivationContext } from "../derivation-state.ts";
import { info } from "../metadata/read-info.ts";
import { formatStatusNotification } from "./format-status-notification.ts";
import { readLastReply } from "./read-last-reply.ts";

export function notifyIdleWithoutResult(ctx: DerivationContext, sessionId: string,
  previousState: "running" | "background", completion: Parameters<OperationCompletionObserver>[0], interruption?: Parameters<OperationCompletionObserver>[1]): boolean {
  if (ctx.closing.has(sessionId) || completion.status !== "completed" || completion.kind === "compact" || completion.resultSubmitted) return false;
  const logFailure = (error: unknown) => ctx.env.log(`Idle notification for derived operation ${completion.operationId} could not be admitted; it will not be replayed.`, error);
  try {
    const child = info(ctx, sessionId);
    if (!child?.owner || child.owner === interruption?.initiatorSessionId || (child.lifecycle === "temporary" && child.phase === "delivered")) return false;
    const { label, manager } = ctx.env.get(sessionId);
    const payload = {
      sessionId, sessionName: label, event: "idle", previousState, state: "idle", outcome: "completed",
      at: new Date().toISOString(), resultSubmitted: false, reason: "idle_without_result", ...readLastReply(manager.getBranch()),
    };
    void ctx.env.deliver(sessionId, child.owner, formatStatusNotification(payload), "followUp").catch(logFailure);
    return true;
  } catch (error) {
    logFailure(error);
    return false;
  }
}
