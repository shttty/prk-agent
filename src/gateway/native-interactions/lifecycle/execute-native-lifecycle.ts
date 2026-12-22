import type { HostContext } from "../../host/host-state.ts";
import type { NativeTarget } from "../../../sessions/native-interaction/native-types.ts";
import type { StoredSession } from "../../../sessions/history/history-types.ts";
import { WireError } from "../../wire/create-error.ts";
import type { SessionManager } from "@earendil-works/pi-coding-agent";

export async function runNativeLifecycle(ctx: HostContext, target: NativeTarget, action: "new" | "clone" | "fork", args?: Record<string, unknown>): Promise<unknown> {
  const entry = ctx.methods.storedSession(target.sessionId);
  const entryId = action === "fork" && typeof args?.entryId === "string" ? args.entryId.trim() : undefined;
  if (action === "fork" && !entryId) throw new WireError("INVALID_REQUEST", "Fork requires a persisted assistant reply entry ID.", { reason: "fork-entry-required" });
  const cloneSource = action === "clone" || action === "fork" ? entry : undefined;
  const { forkLabelChars, labelChars } = ctx.host.config.limits;
  const label = action === "fork" && typeof args?.label === "string" ? args.label.slice(0, Math.min(forkLabelChars, labelChars)) : undefined;
  const prepare = async (manager: SessionManager) => {
    if (entry.projectId !== undefined && entry.projectName !== undefined) {
      manager.appendCustomEntry("gateway-session-project", { version: 1, project: { id: entry.projectId, name: entry.projectName } });
    }
    if (cloneSource) await copyUploads(ctx, cloneSource, manager.getSessionId());
  };
  const created = await ctx.methods.createManagedSession({ target: entry.target, cwd: entry.cwd, ...(ctx.methods.isMainSession(entry.sessionId) ? { main: true } : {}), ...(label ? { label } : {}) }, prepare, cloneSource, entryId);
  return { ...created, selected: true, ...(cloneSource ? { clonedFrom: entry.sessionId, sourceSessionId: entry.sessionId, ...(entryId ? { forkEntryId: entryId } : {}), pythonMemoryCopied: false } : {}) };
}

/** Copied history keeps its attachment paths, so the copy links every upload the source references. A failed copy fails the fork before the new session exists. */
async function copyUploads(ctx: HostContext, source: StoredSession, sessionId: string): Promise<void> {
  try { await ctx.workspace.files.copyUploads({ target: source.target, sessionId: source.sessionId, cwd: "/" }, sessionId); }
  catch (error) {
    await ctx.workspace.files.releaseUploads({ target: source.target, sessionId, cwd: "/" }).catch((cleanup: unknown) => {
      console.error(`[${new Date().toISOString()}] Upload links of abandoned session ${sessionId} could not be released.`, cleanup);
    });
    throw error;
  }
}
