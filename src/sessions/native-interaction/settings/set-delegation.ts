import type { NativeActionRequest, NativeActionResult } from "../../../gateway/wire/wire-types.ts";
import type { NativeContext, NativeTarget } from "../native-types.ts";
import { WireError } from "../../../gateway/wire/create-error.ts";
import { result } from "../dispatch/format-action-result.ts";
import { actionFailure } from "../dispatch/action-failure.ts";

export function setDelegation(_ctx: NativeContext, target: NativeTarget, request: NativeActionRequest): NativeActionResult {
  const level = request.args?.level;
  if (Object.keys(request.args ?? {}).some((key) => key !== "level") || typeof level !== "string" || !target.delegationScope || target.delegationPolicies?.[level]?.scope !== target.delegationScope) {
    throw new WireError("INVALID_REQUEST", "Delegation level must reference a configured delegation policy for this session.", { reason: "delegation-invalid" });
  }
  try {
    if (target.readOnly) throw new WireError("UNAVAILABLE", "Delegation requires a writable session.", { reason: "read-only" });
    if (!target.setDelegation) throw new WireError("UNAVAILABLE", "This session cannot change delegation.", { reason: "setting-unsupported", setting: "delegation" });
    target.setDelegation(level);
    return result(request, "completed", "Delegation updated.", { delegation: level });
  } catch (error) { return actionFailure(request, error); }
}
