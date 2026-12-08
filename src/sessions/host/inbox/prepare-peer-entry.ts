import type { CustomMessageEntryDraft } from "@earendil-works/pi-coding-agent";
import { formatPeerMessages } from "../../../../shared/session-messages/format-peer-messages.ts";
import type { PeerMessage } from "../../../../shared/session-messages/message-types.ts";
import { PEER_MESSAGE_CUSTOM_TYPE } from "../../../../shared/session-messages/peer-message-constants.ts";

export function preparePeerEntry(messages: readonly PeerMessage[]): CustomMessageEntryDraft {
  return {
    type: "custom_message",
    customType: PEER_MESSAGE_CUSTOM_TYPE,
    content: formatPeerMessages(messages),
    display: true,
    details: { peers: messages.map(({ messageId, sender }) => ({ messageId, sender })) },
  };
}
