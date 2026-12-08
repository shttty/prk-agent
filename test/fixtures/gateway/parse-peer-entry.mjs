import { parsePeerMessages } from "../../../shared/session-messages/parse-peer-messages.ts";
import { PEER_MESSAGE_CUSTOM_TYPE } from "../../../shared/session-messages/peer-message-constants.ts";
import { text } from "./assemble-gateway.mjs";

export function parsePeerEntry(message) {
  return message?.role === "custom" && message.customType === PEER_MESSAGE_CUSTOM_TYPE ? parsePeerMessages(text(message)) ?? [] : [];
}
