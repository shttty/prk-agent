import type { StoreContext } from "../store-context-types.ts";
import { hostState } from "../selection/host-state.ts";

function streamsReady(ctx: StoreContext): boolean {
  if (ctx.workbenchSource?.readyState !== EventSource.OPEN) return false;
  const name = ctx.state.selectedSessionId;
  const needsSession = name !== null && !(hostState(ctx) === "closed" && ctx.state.sessions.get(name)?.state === "closed");
  return !needsSession || (ctx.state.session.connection === "connected" && ctx.source?.readyState === EventSource.OPEN);
}

/** Cancels the connection grace timer once active streams settle (or immediately when a stream ends for good). */
export function settleConnectionGrace(ctx: StoreContext, force = false): void {
  if (ctx.connectionGraceTimer === undefined) return;
  if (!force && !streamsReady(ctx)) return;
  clearTimeout(ctx.connectionGraceTimer);
  ctx.connectionGraceTimer = undefined;
}
