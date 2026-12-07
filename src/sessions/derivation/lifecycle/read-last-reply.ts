import type { SessionEntry } from "@earendil-works/pi-coding-agent";

export function readLastReply(branch: readonly SessionEntry[]): {
  lastReply: string | null;
  lastReplyTruncated?: boolean;
  lastReplyEntryId?: string;
  lastToolCall?: { toolCallId: string; toolName: string };
} {
  let lastToolCall: { toolCallId: string; toolName: string } | undefined;
  for (let index = branch.length - 1; index >= 0; index--) {
    const entry = branch[index];
    if (entry?.type !== "message") continue;
    const { message } = entry;
    if (message.role === "user") break;
    if (message.role !== "assistant") continue;
    const text = message.content.flatMap((part) => part.type === "text" ? [part.text] : []).join("");
    if (text.trim()) {
      const chars = Array.from(text);
      const truncated = chars.length > 800;
      return { lastReply: truncated ? `${chars.slice(0, 799).join("")}…` : text, lastReplyTruncated: truncated, lastReplyEntryId: entry.id };
    }
    const toolCall = message.content.findLast((part) => part.type === "toolCall");
    if (!lastToolCall && toolCall) lastToolCall = { toolCallId: toolCall.id, toolName: toolCall.name };
  }
  return { lastReply: null, ...(lastToolCall ? { lastToolCall } : {}) };
}
