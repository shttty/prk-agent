import { dispatch } from "./dispatch.ts";
import { invoke } from "./invoke.ts";
import type { HostContext, SubmitMessageRequest, RejectedSubmission, AcceptedSubmission } from "../host-types.ts";
import { createOperation } from "../operations/create-operation.ts";

import { boundedError } from "../../../diagnostics/session-errors/truncate-error-detail.ts";
import { describeError } from "../../../diagnostics/session-errors/describe-error.ts";
import { describeSessionFailure } from "../../../diagnostics/session-errors/describe-session-failure.ts";
import { reject } from "./reject-request.ts";
import { emit } from "../subscriptions/publish-event.ts";
import { setState } from "../operations/set-host-state.ts";
import { clearFailure } from "../attention/clear-failure.ts";
import { settle } from "../operations/settle-operation.ts";

export async function admit(ctx: HostContext, request: SubmitMessageRequest): Promise<RejectedSubmission | AcceptedSubmission> {
  // Manual compact has no agent loop to drain steer. Acknowledge the wait once, without reserving an operation.
  let waiting = false;
  const refuse = (error: string) => {
    if (!waiting) return reject(ctx, request.requestId, error);
    console.error(`[${new Date().toISOString()}] Gateway queued request ${request.requestId} failed; session ${ctx.sessionId}. ${error}`);
    emit(ctx, "request_rejected", { requestId: request.requestId, details: { code: "queued_input_failed" } });
    return { accepted: false as const, requestId: request.requestId, error };
  };
  while (true) {
    if (ctx.closing || ctx.reloading) return refuse("Host is closing or reloading.");
    const compact = ctx.pendingCompaction ?? (ctx.active?.kind === "compact" ? ctx.active : undefined);
    if (!compact && (ctx.active || ctx.session.isIdle)) break;
    if (!request.userInput) return reject(ctx, request.requestId, "Session is busy; retry when the SDK reports idle.");
    if (!waiting) {
      waiting = true;
      request.onQueued?.(compact || ctx.session.isCompacting ? "compacting" : "starting");
      request = { ...request, queue: request.queue ?? "steer" };
    }
    try { await (compact?.completion.promise ?? ctx.session.waitForIdle()); }
    catch (error) { return refuse(describeError(error, ctx.sessionOptions)); }
  }
  if (ctx.active?.cancelled) return refuse("Cancellation is still settling.");
  if (ctx.active && !request.queue && request.userInput && (ctx.options.onUserSteer || ctx.session.isCompacting)) request = { ...request, queue: "steer" };
  if (ctx.active && !request.queue) return reject(ctx, request.requestId, "queue must be 'steer' or 'followUp' while an operation is active.");
  const operation = ctx.active ?? createOperation(ctx);
  const queued = ctx.active !== undefined;
  ctx.active = operation;
  operation.notificationOnly = false;
  operation.requestIds.add(request.requestId);
  operation.pending += 1;
  // Both queued and extension-handled input are successful SDK admissions, not
  // completed turns. settle() still waits for the SDK's authoritative idle state.
  let invocation: Promise<unknown>;
  try {
    const dispatchInput = (): Promise<unknown> => dispatch(ctx, operation, request, queued);
    const invokeInput = (): Promise<unknown> => invoke(ctx, queued, dispatchInput);
    invocation = ctx.options.extensionHandlers ? ctx.options.extensionHandlers.run(invokeInput) : invokeInput();
  } catch (error) {
    invocation = Promise.reject(error);
  }
  // Acceptance records only this process's SDK invocation; later rejection settles completion as an error.
  emit(ctx, "request_accepted", { requestId: request.requestId, operationId: operation.id, details: { queue: request.queue ?? "initial" } });
  if (!operation.cancelled) setState(ctx, "running");
  if (request.internalNotification === undefined) clearFailure(ctx);
  void invocation.then(undefined, (error: unknown) => {
    operation.error = describeError(error, ctx.sessionOptions);
    const sessionDetail = describeSessionFailure(ctx.session, operation.error, operation.messageCount, ctx.sessionOptions);
    const logDetail = sessionDetail ? `${operation.error}\n\n${sessionDetail}` : operation.error;
    console.error(`[${new Date().toISOString()}] Gateway request ${request.requestId} failed after local acceptance; session ${ctx.sessionId}.\n${boundedError(logDetail, ctx.sessionOptions.errorDetailChars)}`);
  }).finally(() => {
    operation.pending -= 1;
    void settle(ctx, operation);
  });
  return { accepted: true, requestId: request.requestId, operationId: operation.id, sessionId: ctx.sessionId, completion: operation.completion.promise };
}
