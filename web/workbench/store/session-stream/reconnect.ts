import type { StoreContext } from "../store-context-types.ts";
import { closeWorkbenchEventSource } from "../workbench-snapshot/close-workbench-event-source.ts";
import { openWorkbenchEventSource } from "../workbench-snapshot/open-workbench-event-source.ts";
import { hostState } from "../selection/host-state.ts";
import { patchSession } from "../updates/patch-session.ts";
import { withPending } from "../updates/with-pending.ts";
import { closeEventSource } from "./close-event-source.ts";
import { openEventSource } from "./open-event-source.ts";

/** Reopen ended streams, or with `force: true` cancel any in-flight retry backoff and reconnect immediately. */
export async function reconnect(ctx: StoreContext, options?: { force?: boolean }): Promise<boolean> {
  if (ctx.disposed) return false;
  const force = options?.force === true;
  let reopenedWorkbench = false;
  if (!ctx.workbenchSource || ctx.workbenchSource.readyState === EventSource.CLOSED || (force && ctx.workbenchSource.readyState !== EventSource.OPEN)) {
    closeWorkbenchEventSource(ctx);
    openWorkbenchEventSource(ctx);
    reopenedWorkbench = true;
  }
  const name = ctx.state.selectedSessionId;
  if (!name || (hostState(ctx) === "closed" && ctx.state.sessions.get(name)?.state === "closed")) return reopenedWorkbench;
  if (ctx.source && (force ? ctx.source.readyState === EventSource.OPEN : ctx.source.readyState !== EventSource.CLOSED)) return true;
  closeEventSource(ctx);
  patchSession(ctx, { error: null, connection: "connecting", pending: withPending(ctx.state.session.pending, "reconnecting", true) });
  openEventSource(ctx, name, ctx.selectionToken);
  return true;
}
