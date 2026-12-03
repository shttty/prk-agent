import type { HostContext } from "../host/host-state.ts";
import type { EntryDelivery } from "./entry-state.ts";

export function registerEntryPeer(ctx: HostContext, entryId: string, deliver: EntryDelivery): () => void {
  const online = ctx.entries.online;
  online.set(entryId, deliver);
  return () => { if (online.get(entryId) === deliver) online.delete(entryId); };
}
