import type { StoreContext } from "../store-context-types.ts";
import { closeObservedEventSource } from "../observation/close-observed-event-source.ts";

export function closeWorkbenchEventSource(ctx: StoreContext) {
  closeObservedEventSource(ctx.workbenchSource);
  ctx.workbenchSource = null;
}
