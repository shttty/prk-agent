import type { NativeActionRequest, NativeActionResult, WireParams } from "../../../gateway/wire/wire-types.ts";
import type { NativeCode } from "../../../gateway/wire/native-code.ts";

export function result(request: NativeActionRequest, status: NativeActionResult["status"], data: unknown, code?: NativeCode, params?: WireParams): NativeActionResult {
  return { requestId: request.requestId, action: request.action, command: request.action, status, ...(code === undefined ? {} : { code }), ...(params === undefined ? {} : { params }), ...(data === undefined ? {} : { data }) };
}
