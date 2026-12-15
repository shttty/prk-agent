import type { StoreContext } from "../store-context-types.ts";
import { hostState } from "../selection/host-state.ts";
import { patchSession } from "../updates/patch-session.ts";
import { reconnect } from "../session-stream/reconnect.ts";
import { settleConnectionGrace } from "./settle-connection-grace.ts";
import { startConnectionGrace } from "./start-connection-grace.ts";

export type ConnectionResumeOptions = { refreshOpen?: boolean; now?: number; graceMs?: number };

/** The browser may report a stale OPEN stream after any time in the background; reopen both subscriptions silently. */
export function handleConnectionResume(ctx: StoreContext, options?: ConnectionResumeOptions) {
  if (ctx.disposed) return;
  const now = options?.now ?? Date.now();
  if (globalThis.document?.visibilityState === "hidden") {
    if (ctx.hiddenAt === null) ctx.hiddenAt = now;
    return;
  }
  const awayMs = ctx.hiddenAt !== null ? Math.max(0, now - ctx.hiddenAt) : 0;
  ctx.hiddenAt = null;
  if (typeof globalThis.EventSource !== "function") return;
  const reopenOpen = options?.refreshOpen === true || awayMs > 0;
  const name = ctx.state.selectedSessionId;
  const needsSession = name !== null && !(hostState(ctx) === "closed" && ctx.state.sessions.get(name)?.state === "closed");
  const workbenchNeedsReopen = !ctx.workbenchSource || (reopenOpen ? true : ctx.workbenchSource.readyState !== EventSource.OPEN);
  const sessionNeedsReopen = needsSession && (!ctx.source || (reopenOpen ? true : ctx.source.readyState !== EventSource.OPEN));
  if (!workbenchNeedsReopen && !sessionNeedsReopen) {
    settleConnectionGrace(ctx, true);
    return;
  }
  if (ctx.state.session.banner?.connection) patchSession(ctx, { banner: null });
  startConnectionGrace(ctx, options?.graceMs);
  void reconnect(ctx, { force: true, reopenOpen });
}
