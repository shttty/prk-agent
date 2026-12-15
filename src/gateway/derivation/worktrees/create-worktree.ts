import type { TargetLease } from "../../../target-channel/lease/lease-types.ts";
import type { HostContext } from "../../host/host-state.ts";
import type { DerivedSessionInfo } from "../../../plugins/sessions/session-types.ts";

export async function createWorktree(ctx: HostContext, lease: TargetLease, cwd: string, sessionId: string) {
  const result = await lease.request("worktrees", "create", { cwd, sessionId }, ctx.host.config.targetConnection.worktreeCreateTimeoutMs);
  for (const key of ["repoRoot", "worktreeRoot", "baseCommit", "cwd"] as const) {
    if (typeof result[key] !== "string" || !result[key]) throw new Error(`Target returned invalid worktree ${key}.`);
  }
  return result as Required<Pick<DerivedSessionInfo, "repoRoot" | "worktreeRoot" | "baseCommit">> & { isolated: true; cwd: string };
}
