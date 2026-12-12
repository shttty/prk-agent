import { sessionEntryToContextMessages, type CustomMessageEntry } from "@earendil-works/pi-coding-agent";
import { readPeerAddresses } from "../../../../shared/session-messages/read-peer-addresses.ts";
import type { HostContext } from "../host-types.ts";
import { emit } from "../subscriptions/publish-event.ts";
import { removeInboxPeers } from "./remove-inbox-peers.ts";

export function confirmPeerEntry(ctx: HostContext, entry: CustomMessageEntry): void {
  const ids = new Set(readPeerAddresses(entry.details).map(({ messageId }) => messageId));
  const operation = ctx.active;
  if (operation?.notificationOnly && ctx.inbox.some(({ message }) => !message.statusNotice && ids.has(message.messageId))) {
    operation.notificationOnly = false;
  }
  if (!removeInboxPeers(ctx, ids)) return;
  if (operation?.peerStartId && ids.has(operation.peerStartId)) delete operation.peerStartId;
  for (const id of ids) operation?.requestIds.add(`session-message:${id}`);
  const [message] = sessionEntryToContextMessages(entry);
  emit(ctx, "session_event", {
    operationId: operation?.id,
    details: { sdkType: "entry_appended", entryId: entry.id, message },
  });
}
