import type { ContextEvent, ContextEventResult, ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { PeerRosterRow } from "../session-types.ts";

const entryType = "gateway-peer-roster";

export function applyPeerRoster(
  { messages }: ContextEvent,
  { sessionManager }: Pick<ExtensionContext, "sessionManager">,
  pi: Pick<ExtensionAPI, "appendEntry">,
  readRoster: () => readonly PeerRosterRow[] | undefined,
): ContextEventResult | undefined {
  const branch = sessionManager.getBranch();
  const records = new Map<number, string>();
  let lastFingerprint: string | undefined;
  // Kept user messages may predate the compaction entry; roster records from that window do not replay.
  for (const entry of branch.slice(branch.findLastIndex(({ type }) => type === "compaction") + 1)) {
    if (entry.type !== "custom" || entry.customType !== entryType) continue;
    const data = entry.data;
    if (typeof data !== "object" || data === null ||
      !("anchorTimestamp" in data) || typeof data.anchorTimestamp !== "number" ||
      !("fingerprint" in data) || typeof data.fingerprint !== "string" ||
      !("text" in data) || typeof data.text !== "string") continue;
    records.set(data.anchorTimestamp, data.text);
    lastFingerprint = data.fingerprint;
  }

  const lastUser = messages.at(-1);
  const roster = lastUser?.role === "user" && !records.has(lastUser.timestamp) ? readRoster() : undefined;
  if (lastUser?.role === "user" && roster !== undefined) {
    const peers = roster.toSorted((a, b) => a.sessionId.localeCompare(b.sessionId));
    const fingerprint = JSON.stringify(peers.map(({ sessionId, label }) => [sessionId, label]));
    if (fingerprint !== lastFingerprint && (lastFingerprint !== undefined || peers.length)) {
      const text = `\n\n[同级会话表 / Peer Roster]\n${JSON.stringify(peers)}`;
      pi.appendEntry(entryType, { anchorTimestamp: lastUser.timestamp, fingerprint, text });
      records.set(lastUser.timestamp, text);
    }
  }

  if (records.size === 0) return;
  return { messages: messages.map((message) => {
    if (message.role !== "user") return message;
    const text = records.get(message.timestamp);
    if (text === undefined) return message;
    return { ...message, content: typeof message.content === "string" ? message.content + text : [...message.content, { type: "text", text }] };
  }) };
}
