import { DEFAULT_DELEGATION_POLICIES } from "../../../config/session/delegation-levels.ts";
import { resolveDelegationLevel } from "../../../config/session/resolve-delegation-level.ts";
import type { RuntimeContext } from "../runtime-state.ts";

export function readDelegation(ctx: RuntimeContext): string {
  const settings = ctx.dependencies.sessions?.delegationSettings();
  const saved = ctx.delegation;
  const level = resolveDelegationLevel(saved, settings?.delegation ?? ctx.sessionOptions.delegation, settings?.delegationPolicies ?? DEFAULT_DELEGATION_POLICIES);
  if (level === saved) {
    ctx.reportedMissingDelegation = undefined;
  } else if (ctx.reportedMissingDelegation !== saved) {
    ctx.reportedMissingDelegation = saved;
    console.warn(`[${new Date().toISOString()}] Session ${ctx.sessionManager.getSessionId()}: delegation policy ${JSON.stringify(saved)} is no longer configured; using ${JSON.stringify(level)}.`);
  }
  return level;
}
