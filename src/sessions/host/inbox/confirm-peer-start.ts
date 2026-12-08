import { PEER_MESSAGE_CUSTOM_TYPE } from "../../../../shared/session-messages/peer-message-constants.ts";
import { readPeerAddresses } from "../../../../shared/session-messages/read-peer-addresses.ts";
import type { HostContext } from "../host-types.ts";
import { confirmPeerEntry } from "./confirm-peer-entry.ts";

export function confirmPeerStart(ctx: HostContext): void {
  const id = ctx.active?.peerStartId;
  if (id === undefined) return;
  // Pi emits message_end before storing a triggering custom message. At the context hook
  // the entry is readable; use the same durable confirmation as the turn_end path.
  const manager = ctx.session.sessionManager;
  for (let entry = manager.getLeafEntry(); entry; entry = entry.parentId ? manager.getEntry(entry.parentId) : undefined) {
    if (entry.type === "custom_message" && entry.customType === PEER_MESSAGE_CUSTOM_TYPE
      && readPeerAddresses(entry.details)[0]?.messageId === id) {
      confirmPeerEntry(ctx, entry);
      return;
    }
  }
}
