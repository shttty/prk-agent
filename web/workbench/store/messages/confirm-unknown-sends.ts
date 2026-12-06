import type { StoreContext } from "../store-context-types.ts";
import { confirmUnknownSend } from "./confirm-unknown-send.ts";

/** A failed confirmation leaves the receipt unknown until a new snapshot or an explicit bubble action tries again. */
export function confirmUnknownSends(ctx: StoreContext) {
  for (const [requestId, entry] of ctx.state.session.localMessages) {
    if (entry.status === "unknown" && !entry.unconfirmable && !ctx.sendChecks.has(requestId)) {
      void confirmUnknownSend(ctx, requestId).catch(() => {});
    }
  }
}
