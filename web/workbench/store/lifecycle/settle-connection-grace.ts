import type { StoreContext } from "../store-context-types.ts";
import { hostState } from "../selection/host-state.ts";
import { patch } from "../updates/patch.ts";
import { lostLink } from "./lost-link.ts";

function streamsReady(ctx: StoreContext): boolean {
  if (ctx.workbenchSource?.readyState !== EventSource.OPEN) return false;
  const name = ctx.state.selectedSessionId;
  const needsSession = name !== null && !(hostState(ctx) === "closed" && ctx.state.sessions.get(name)?.state === "closed");
  return !needsSession || (ctx.state.session.connection === "connected" && ctx.source?.readyState === EventSource.OPEN);
}

/** A stream came back (or ended for good, `force`): a lost link now names whatever is still down, and once active
 * streams settle the grace window ends and the shared backoff resets. `force` ends only the grace window. */
export function settleConnectionGrace(ctx: StoreContext, force = false): void {
  const lost = ctx.state.linkLost === null ? null : lostLink(ctx);
  if (lost !== ctx.state.linkLost) patch(ctx, { linkLost: lost });
  const ready = streamsReady(ctx);
  if (!force && !ready) return;
  clearTimeout(ctx.connectionGraceTimer);
  ctx.connectionGraceTimer = undefined;
  if (!ready) return;
  clearTimeout(ctx.reconnectTimer);
  ctx.reconnectTimer = undefined;
  ctx.reconnectAttempt = 0;
  if (ctx.state.reconnectAt !== null) patch(ctx, { reconnectAt: null });
}
