import type { StoreContext } from "../store-context-types.ts";
import { patch } from "../updates/patch.ts";
import { lostLink } from "./lost-link.ts";

const CONNECTION_GRACE_MS = 3_000;

/** (Re)starts the window in which dropped streams reconnect silently; when it ends, whatever is still down is lost. */
export function startConnectionGrace(ctx: StoreContext, graceMs = CONNECTION_GRACE_MS): void {
  clearTimeout(ctx.connectionGraceTimer);
  ctx.connectionGraceTimer = setTimeout(() => {
    ctx.connectionGraceTimer = undefined;
    if (ctx.disposed) return;
    const lost = lostLink(ctx);
    if (lost) patch(ctx, { linkLost: lost });
  }, graceMs);
}
