import type { TargetLease } from "../../../target-channel/lease/lease-types.ts";
import type { HostContext } from "../../host/host-state.ts";
import { readDerivedSession } from "../../../sessions/derivation/read-derived-session.ts";

export async function releaseWorktree(ctx: HostContext, sessionId: string, rollbackLease?: TargetLease): Promise<void> {
  try {
    const entry = rollbackLease === undefined ? ctx.methods.storedSession(sessionId) : undefined;
    const state = entry && readDerivedSession(entry.manager, ctx.derivation.derivationSchemas);
    if (entry && !state?.isolated) return;
    const patch = state?.lifecycle === "temporary" && state.phase === "delivered" ? state.result?.patch : undefined;
    const delivered = patch && { path: patch.path };
    const lease = rollbackLease ?? ctx.host.channels.acquire(entry!.target);
    try {
      const { outcome, reason } = await lease.request("worktrees", "release", { sessionId, baseCommit: state?.baseCommit, delivered });
      if (outcome !== "removed" && outcome !== "gone" && !(outcome === "retained" && typeof reason === "string")) {
        throw new Error("Invalid worktree release response.");
      }
      console.info(`[${new Date().toISOString()}] Worktree ${sessionId} ${outcome}${reason ? `: ${reason}` : ""}`);
    } finally { if (!rollbackLease) await lease.release(); }
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Worktree ${sessionId} release failed.`, error);
  }
}
