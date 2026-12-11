import type { SessionEntry } from "@earendil-works/pi-coding-agent";
import { PEER_MESSAGE_CUSTOM_TYPE } from "../../../shared/session-messages/peer-message-constants.ts";

/** True when a native branch entry starts a conversation turn (user input or peer message batch). */
export function startsHistoryTurn(entry: SessionEntry): boolean {
  return entry.type === "message" && entry.message.role === "user"
    || entry.type === "custom_message" && entry.customType === PEER_MESSAGE_CUSTOM_TYPE;
}
