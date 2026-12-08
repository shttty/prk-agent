import type { HostContext, Operation } from "../host-types.ts";
import { PEER_MESSAGE_CUSTOM_TYPE } from "../../../../shared/session-messages/peer-message-constants.ts";
import { readPeerAddresses } from "../../../../shared/session-messages/read-peer-addresses.ts";
import { recordDiscard } from "./record-discarded-peer.ts";

export function recordUnprocessed(ctx: HostContext, operation: Operation, reason: string): void {
  const messages = ctx.session.messages;
  let start = operation.messageCount;
  for (let index = messages.length - 1; index >= start; index--) {
    const message = messages[index];
    if (message?.role === "assistant" && message.stopReason === "stop") { start = index + 1; break; }
  }
  for (let index = start; index < messages.length; index++) {
    const message = messages[index];
    if (message?.role === "custom" && message.customType === PEER_MESSAGE_CUSTOM_TYPE) {
      recordDiscard(ctx, readPeerAddresses(message.details), reason, "delivered-but-unprocessed");
    }
  }
}
