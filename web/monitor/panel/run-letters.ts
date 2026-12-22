import type { ThreadMessage } from "@assistant-ui/react";
import type { TranscriptMessage } from "../../chat/conversation/conversation-types.ts";
import { projectedMessage } from "../../chat/conversation/messages/projected-message.ts";

/**
 * Letters of the running operation. Same clock rule as operationPromptRecorded: a row stamped at or after the operation's
 * start belongs to it, so the letter that woke the run counts. Without a running operation there is no current run.
 */
export function runLetters(messages: readonly ThreadMessage[], startedAt: number | undefined): TranscriptMessage[] {
  if (startedAt === undefined) return [];
  return messages.flatMap((row) => {
    const message = projectedMessage(row);
    const { peerMessage, sdkTimestamp } = message.metadata.custom;
    return peerMessage && peerMessage.report.kind !== "status" && sdkTimestamp !== undefined && sdkTimestamp >= startedAt ? [message] : [];
  });
}
