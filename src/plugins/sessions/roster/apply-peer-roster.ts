import type { ContextEvent, ContextEventResult, ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { PEER_MESSAGE_CUSTOM_TYPE } from "../../../../shared/session-messages/peer-message-constants.ts";
import { readPeerAddresses } from "../../../../shared/session-messages/read-peer-addresses.ts";
import type { PeerRosterRow } from "../session-types.ts";

const entryType = "gateway-peer-roster";

export function applyPeerRoster(
  { messages }: ContextEvent,
  { sessionManager }: Pick<ExtensionContext, "sessionManager">,
  pi: Pick<ExtensionAPI, "appendEntry">,
  readRoster: () => readonly PeerRosterRow[] | undefined,
): ContextEventResult | undefined {
  const branch = sessionManager.getBranch();
  const records = new Map<number | string, string>();
  let lastFingerprint: string | undefined;
  // Kept input may predate the compaction entry; roster records from that window do not replay.
  for (const entry of branch.slice(branch.findLastIndex(({ type }) => type === "compaction") + 1)) {
    if (entry.type !== "custom" || entry.customType !== entryType) continue;
    const data = entry.data;
    if (typeof data !== "object" || data === null ||
      !("fingerprint" in data) || typeof data.fingerprint !== "string" ||
      !("text" in data) || typeof data.text !== "string") continue;
    const anchor = "anchorTimestamp" in data && typeof data.anchorTimestamp === "number" ? data.anchorTimestamp
      : "anchorPeerId" in data && typeof data.anchorPeerId === "string" ? data.anchorPeerId : undefined;
    if (anchor === undefined) continue;
    records.set(anchor, data.text);
    lastFingerprint = data.fingerprint;
  }

  const anchor = rosterAnchor(messages.at(-1));
  const roster = anchor !== undefined && !records.has(anchor) ? readRoster() : undefined;
  if (anchor !== undefined && roster !== undefined) {
    const peers = roster.toSorted((a, b) => a.sessionId.localeCompare(b.sessionId));
    const fingerprint = JSON.stringify(peers.map(({ sessionId, label }) => [sessionId, label]));
    if (fingerprint !== lastFingerprint && (lastFingerprint !== undefined || peers.length)) {
      const text = `\n\n[同级会话表 / Peer Roster]\n${JSON.stringify(peers)}`;
      const origin = typeof anchor === "number" ? { anchorTimestamp: anchor } : { anchorPeerId: anchor };
      pi.appendEntry(entryType, { ...origin, fingerprint, text });
      records.set(anchor, text);
    }
  }

  if (records.size === 0) return;
  return { messages: messages.map((message) => {
    if (message.role !== "user" && message.role !== "custom") return message;
    const anchor = rosterAnchor(message);
    const text = anchor === undefined ? undefined : records.get(anchor);
    if (text === undefined) return message;
    return { ...message, content: typeof message.content === "string" ? message.content + text : [...message.content, { type: "text", text }] };
  }) };
}

function rosterAnchor(message: ContextEvent["messages"][number] | undefined): number | string | undefined {
  if (message?.role === "user") return message.timestamp;
  if (message?.role === "custom" && message.customType === PEER_MESSAGE_CUSTOM_TYPE) return readPeerAddresses(message.details)[0]?.messageId;
}
