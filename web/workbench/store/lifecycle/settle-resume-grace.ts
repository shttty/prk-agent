import type { StoreContext } from "../store-context-types.ts";
import { hostState } from "../selection/host-state.ts";

function streamsReady(ctx: StoreContext): boolean {
  if (ctx.workbenchSource?.readyState !== EventSource.OPEN) return false;
  const name = ctx.state.selectedSessionId;
  const needsSession = name !== null && !(hostState(ctx) === "closed" && ctx.state.sessions.get(name)?.state === "closed");
  return !needsSession || (ctx.state.session.connection === "connected" && ctx.source?.readyState === EventSource.OPEN);
}

/** Cancels the silent foreground-resume grace timer once active streams settle (or immediately on fatal refusal). */
export function settleResumeGrace(ctx: StoreContext, force = false): void {
  if (ctx.resumeBannerTimer === undefined && !ctx.deferredConnectionBanner) return;
  if (!force && !streamsReady(ctx)) return;
  clearTimeout(ctx.resumeBannerTimer);
  ctx.resumeBannerTimer = undefined;
  ctx.deferredConnectionBanner = null;
}
