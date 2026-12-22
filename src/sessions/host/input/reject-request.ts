import type { HostContext, RejectedSubmission } from "../host-types.ts";
import type { NativeCode } from "../../../gateway/wire/native-code.ts";
import type { WireParams } from "../../../gateway/wire/wire-types.ts";
import { emit } from "../subscriptions/publish-event.ts";

/** `error` is an English diagnostic; clients render `code` and `params`. */
export function reject(ctx: HostContext, requestId: string, error: string, code: NativeCode, params?: WireParams): RejectedSubmission {
  const coded = { code, ...(params === undefined ? {} : { params }) };
  emit(ctx, "request_rejected", { requestId, details: { error, ...coded } });
  return { accepted: false, requestId, error, ...coded };
}
