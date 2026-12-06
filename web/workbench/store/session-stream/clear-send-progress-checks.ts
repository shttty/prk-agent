import type { StoreContext } from "../store-context-types.ts";

export function clearSendProgressChecks(ctx: StoreContext) {
  ctx.sendProgressChecks.forEach((cancel) => cancel());
}
