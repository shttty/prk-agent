import type { ThreadMessage } from "@assistant-ui/react";
import type { ToolCallPart, TranscriptMessage } from "../conversation/conversation-types.ts";
import { projectedMessage } from "../conversation/messages/projected-message.ts";

/** Only the visible branch since the last human prompt. Peer deliveries also have role=user. */
export function turnActivity(messages: readonly ThreadMessage[]) {
  const letters: TranscriptMessage[] = [];
  const tools: ToolCallPart[] = [];
  const start = messages.findLastIndex((row) => {
    if (row.role !== "user") return false;
    const { peerMessage, sendState } = projectedMessage(row).metadata.custom;
    return !peerMessage && !sendState;
  });
  for (let i = start + 1; i < messages.length; i++) {
    const row = messages[i];
    if (!row) continue;
    const message = projectedMessage(row);
    const peer = message.metadata.custom.peerMessage;
    if (peer && peer.report.kind !== "status") letters.push(message);
    for (const part of message.content) if (part.type === "tool-call") tools.push(part);
  }
  return { letters, tools };
}
