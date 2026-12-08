import type { HostContext, Operation } from "../host-types.ts";
import { describeError } from "../../../diagnostics/session-errors/describe-error.ts";
import { setState } from "./set-host-state.ts";
import { discardQueued } from "./discard-queued-input.ts";
import { emit } from "../subscriptions/publish-event.ts";
import { settle } from "./settle-operation.ts";

export function requestCancel(ctx: HostContext, operation: Operation, reason = "User cancelled the previous run.", initiatorSessionId?: string): void {
  if (operation.cancelled) {
    if (initiatorSessionId === undefined && operation.cancelInitiatorSessionId !== undefined) {
      operation.cancelReason = reason;
      delete operation.cancelInitiatorSessionId;
    }
    return;
  }
  operation.cancelled = true;
  operation.cancelReason = reason;
  if (initiatorSessionId !== undefined) operation.cancelInitiatorSessionId = initiatorSessionId;
  setState(ctx, "cancel_requested");
  ctx.options.extensionUi?.cancel(operation.userCancelled && initiatorSessionId === undefined ? "operation" : undefined);
  try { discardQueued(ctx, operation); }
  catch (error) {
    operation.error = describeError(error, ctx.sessionOptions);
    operation.unknown = true;
  }
  emit(ctx, "operation_cancel_requested", { operationId: operation.id, details: { returnedMessages: [...operation.returnedMessages] } });
  if (operation.pythonStarted) operation.unknown = true;
  ctx.options.extensionHandlers?.cancel();
  const aborting = ctx.session.abort().catch((error: unknown) => { operation.error = describeError(error, ctx.sessionOptions); });
  operation.aborting = aborting;
  void aborting.then(() => settle(ctx, operation));
}
