import type { StoreContext } from "../store-context-types.ts";
import { reconnect } from "./reconnect.ts";

/** Observe progress from before the POST; if it is accepted before SSE moves, give the stream time to catch up. */
export function watchSendProgress(ctx: StoreContext, timeoutMs = 2_500): (accepted: boolean) => void {
  const source = ctx.source;
  if (!source) return () => {};
  const token = ctx.selectionToken;
  const streamId = ctx.state.session.streamId;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => {
    clearTimeout(timer);
    ctx.sendProgressChecks.delete(cancel);
  };
  ctx.sendProgressChecks.add(cancel);
  return (accepted) => {
    if (!accepted) { cancel(); return; }
    if (!ctx.sendProgressChecks.has(cancel)) return;
    timer = setTimeout(() => {
      cancel();
      if (ctx.source === source && ctx.selectionToken === token && ctx.state.session.streamId === streamId) {
        void reconnect(ctx, { force: true, reopenOpen: true, sessionOnly: true });
      }
    }, timeoutMs);
  };
}
