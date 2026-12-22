import { DEFAULT_DELEGATION_POLICIES } from "../../../config/session/delegation-levels.ts";
import { resolveDelegationLevel } from "../../../config/session/resolve-delegation-level.ts";
import type { RuntimeContext } from "../runtime-state.ts";

export function readDelegation(ctx: RuntimeContext): string {
  const settings = ctx.dependencies.sessions?.delegationSettings() ?? {
    scope: "session", delegation: ctx.sessionOptions.delegation, delegationPolicies: DEFAULT_DELEGATION_POLICIES,
  };
  const saved = ctx.delegation;
  const level = resolveDelegationLevel(saved, settings);
  if (level === saved) {
    ctx.reportedMissingDelegation = undefined;
  } else if (ctx.reportedMissingDelegation !== saved) {
    ctx.reportedMissingDelegation = saved;
    console.warn(`[${new Date().toISOString()}] Session ${ctx.sessionManager.getSessionId()}: delegation policy ${JSON.stringify(saved)} is unavailable for this session; using ${JSON.stringify(level)}.`);
  }
  return level;
}
