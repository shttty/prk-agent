import type { NativeActionRequest, NativeActionResult } from "../../../gateway/wire/wire-types.ts";
import type { NativeContext, NativeTarget } from "../native-types.ts";
import { result } from "./format-action-result.ts";
import { actionFailure } from "./action-failure.ts";
import { argumentText } from "./read-text-argument.ts";
import { operationKey } from "./identify-request.ts";

export async function cancelNative(ctx: NativeContext, target: NativeTarget, request: NativeActionRequest): Promise<NativeActionResult> {
  const { running } = ctx;
  const requestId = argumentText(request.args, "requestId");
  if (!requestId) return result(request, "failed", { executed: false }, "cancel-request-id-required");
  const pending = running.get(operationKey(target, requestId));
  if (!pending) return result(request, "unavailable", { executed: false }, "cancel-not-running");
  try { await pending.cancel(); }
  catch (error) {
    const failure = actionFailure(request, error);
    return { ...failure, status: "unavailable", data: { executed: false } };
  }
  return result(request, "completed", { executed: true, requestId, sessionId: target.sessionId, acknowledged: true, outcomePending: true, targetAction: pending.action }, "cancel-requested");
}
