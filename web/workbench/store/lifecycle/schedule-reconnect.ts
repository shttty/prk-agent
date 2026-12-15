import type { StoreContext } from "../store-context-types.ts";
import { patch } from "../updates/patch.ts";
import { reconnect } from "../session-stream/reconnect.ts";

const FIRST_DELAY_MS = 1_000;
const MAX_DELAY_MS = 30_000;

/** Both streams share one backoff: 1 s doubling to 30 s, jittered to 50–100 %. While hidden, the return to the
 * foreground reopens them instead. */
export function scheduleReconnect(ctx: StoreContext): void {
  if (ctx.reconnectTimer !== undefined || globalThis.document?.visibilityState === "hidden") return;
  const delay = Math.min(MAX_DELAY_MS, FIRST_DELAY_MS * 2 ** ctx.reconnectAttempt) * (0.5 + 0.5 * Math.random());
  ctx.reconnectAttempt += 1;
  ctx.reconnectTimer = setTimeout(() => {
    ctx.reconnectTimer = undefined;
    if (!ctx.disposed) void reconnect(ctx);
  }, delay);
  patch(ctx, { reconnectAt: Date.now() + delay });
}
