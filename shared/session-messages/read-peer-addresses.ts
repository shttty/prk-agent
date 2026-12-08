import type { PeerMessage } from "./message-types.ts";

type PeerAddress = Pick<PeerMessage, "messageId" | "sender">;

export function readPeerAddresses(details: unknown): readonly PeerAddress[] {
  if (!details || typeof details !== "object" || !("peers" in details) || !Array.isArray(details.peers)) return [];
  const peers: unknown[] = details.peers;
  return peers.filter((peer): peer is PeerAddress => !!peer && typeof peer === "object"
    && "messageId" in peer && typeof peer.messageId === "string" && "sender" in peer && typeof peer.sender === "string");
}
