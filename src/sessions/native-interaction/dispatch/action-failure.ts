import { WireError } from "../../../gateway/wire/create-error.ts";
import type { NativeActionRequest, NativeActionResult, WireParams } from "../../../gateway/wire/wire-types.ts";
import { result } from "./format-action-result.ts";
import { isNativeCancellation } from "./is-cancellation.ts";

export function actionFailure(request: NativeActionRequest, error: unknown): NativeActionResult {
  const status = isNativeCancellation(error, request.action) ? "cancelled" : "failed";
  const data = status === "cancelled" || !(error instanceof WireError) ? { outcomeUnknown: true } : { executed: false };
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof WireError && error.details?.reason) return result(request, status, message, data, error.details.reason, reasonParams(error));
  if (status === "cancelled") return result(request, status, message, data, "operation-cancelled");
  return result(request, status, message, data, "unexpected", { detail: message });
}

/** Scalar detail fields next to `reason` are the code's parameters. */
function reasonParams(error: WireError): WireParams | undefined {
  const params = Object.fromEntries(Object.entries(error.details ?? {})
    .filter((entry): entry is [string, string | number] => entry[0] !== "reason" && (typeof entry[1] === "string" || typeof entry[1] === "number")));
  return Object.keys(params).length ? params : undefined;
}
