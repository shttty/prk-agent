import type { DelegationSettings } from "../../config/session/delegation-levels.ts";
import type { HostContext } from "../host/host-state.ts";

export function readDelegationSettings(ctx: HostContext, sessionId?: string): DelegationSettings {
  const scope = sessionId !== undefined && ctx.methods.isMainSession(sessionId) ? "main" : "session";
  return { scope, delegation: ctx.host.config[scope].delegation, delegationPolicies: ctx.derivation.derivationConfig.delegationPolicies };
}
