import type { EntryMessage } from "../../../../shared/entry-bindings/entry-types.ts";
import type { ClientContext } from "../client-state.ts";

export function subscribeEntryEvents(ctx: ClientContext, listener: (event: EntryMessage) => void): () => void {
  ctx.entryListeners.add(listener);
  return () => { ctx.entryListeners.delete(listener); };
}
