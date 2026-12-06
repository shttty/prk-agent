import type { StoreContext } from "../store-context-types.ts";
import { closeWorkbenchEventSource } from "../workbench-snapshot/close-workbench-event-source.ts";
import { openWorkbenchEventSource } from "../workbench-snapshot/open-workbench-event-source.ts";
import { hostState } from "../selection/host-state.ts";
import { patchSession } from "../updates/patch-session.ts";
import { withPending } from "../updates/with-pending.ts";
import { closeEventSource } from "./close-event-source.ts";
import { openEventSource } from "./open-event-source.ts";

/** Reopen ended streams; `force` skips retry backoff on CONNECTING streams, and `reopenOpen` also replaces stale OPEN ones. */
export async function reconnect(ctx: StoreContext, options?: { force?: boolean; reopenOpen?: boolean; sessionOnly?: boolean }): Promise<boolean> {
  if (ctx.disposed) return false;
  const force = options?.force === true;
  const reopenOpen = options?.reopenOpen === true;
  let reopenedWorkbench = false;
  if (!options?.sessionOnly && (!ctx.workbenchSource || reopenOpen || ctx.workbenchSource.readyState === EventSource.CLOSED || (force && ctx.workbenchSource.readyState !== EventSource.OPEN))) {
    closeWorkbenchEventSource(ctx);
    openWorkbenchEventSource(ctx);
    reopenedWorkbench = true;
  }
  const name = ctx.state.selectedSessionId;
  if (!name || (hostState(ctx) === "closed" && ctx.state.sessions.get(name)?.state === "closed")) return reopenedWorkbench;
  if (ctx.source && !reopenOpen && (force ? ctx.source.readyState === EventSource.OPEN : ctx.source.readyState !== EventSource.CLOSED)) return true;
  closeEventSource(ctx);
  patchSession(ctx, { error: null, connection: "connecting", pending: withPending(ctx.state.session.pending, "reconnecting", true) });
  openEventSource(ctx, name, ctx.selectionToken, reopenOpen);
  return true;
}
