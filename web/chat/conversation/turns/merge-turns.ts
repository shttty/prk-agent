import { safeText } from "../../../workbench/payloads/safe-text.js";
import { hasRunningTool } from "../tools/has-running-tool.ts";
import { mergedStatus } from "../tools/merged-status.ts";
import { contentText } from "../content-text.ts";
import type { MessageCustom, MessagePart, MessageStatus, TranscriptMessage } from "../conversation-types.ts";

type TurnBoundary = {
  assistant?: TranscriptMessage;
  trailing: TranscriptMessage[];
  earlierText: string;
  earlierSource?: MessageCustom;
  turnStartedAt?: number;
};
/**
 * A peer or system row interrupts the layout, not the user's turn. Keep just the
 * last assistant and any following notices outside the stable prefix: a live
 * continuation can still take over its actions or append to its parts.
 */
export function mergeTurns(messages: TranscriptMessage[], before?: TurnBoundary) {
  const output: TranscriptMessage[] = [];
  let assistant = before?.assistant;
  let turnStartedAt = before?.turnStartedAt;
  const trailing = before?.trailing.slice() ?? [];
  const earlier = before?.earlierText ? [before.earlierText] : [];
  let earlierSource = before?.earlierSource;
  let copies: string[] | undefined;
  const finishRow = () => {
    if (assistant && copies) {
      assistant.metadata.custom.copyText = copies.filter(Boolean).join("\n");
      if (!assistant.content.length) assistant.content.push({ type: "text", text: "" });
      copies = undefined;
    }
  };
  const releaseRow = (continues: boolean) => {
    finishRow();
    if (assistant) {
      const custom = assistant.metadata.custom;
      if (continues) {
        const text = copyText(assistant);
        if (text) earlier.push(text);
        if (custom.entryId) earlierSource = custom;
        output.push(withActions(assistant, false));
      } else if (earlier.length) {
        const source = custom.entryId ? custom : earlierSource;
        output.push(withActions(assistant, {
          copyText: [...earlier, copyText(assistant)].filter(Boolean).join("\n"),
          entryId: source?.entryId, entrySessionId: source?.entrySessionId,
        }));
      } else output.push(assistant);
      assistant = undefined;
    }
    output.push(...trailing);
    trailing.length = 0;
  };
  for (const message of messages) {
    const custom = message.metadata.custom;
    if (message.role !== "assistant") {
      if (message.role === "user" && !custom.peerMessage && !custom.pending) {
        releaseRow(false);
        earlier.length = 0;
        earlierSource = undefined;
        turnStartedAt = custom.sdkTimestamp;
      }
      if (assistant) trailing.push(message);
      else output.push(message);
      continue;
    }
    const answerAt = custom.toolOnly ? undefined : custom.sdkTimestamp;
    // A snapshot message can already hold a tool call whose live run has not ended.
    const ownStatus: MessageStatus | undefined = hasRunningTool(message.content) ? { type: "running" } : message.status;
    if (!assistant || trailing.length || custom.extensionNode || assistant.metadata.custom.extensionNode) {
      releaseRow(true);
      assistant = { ...message, status: ownStatus, metadata: { ...message.metadata, custom: { ...custom, ...(turnStartedAt ? { turnStartedAt } : {}), ...(answerAt ? { answerAt } : {}) } } };
      continue;
    }
    // The first merge owns a fresh part list, including when resuming the cached assistant.
    if (!copies) {
      copies = [copyText(assistant)];
      assistant = { ...assistant, content: assistant.content.filter(visiblePart), metadata: { ...assistant.metadata } };
    }
    copies.push(copyText(message));
    for (const part of message.content) if (visiblePart(part)) assistant.content.push(part);
    assistant.status = mergedStatus(assistant.status, ownStatus);
    const previous = assistant.metadata.custom;
    assistant.metadata.custom = {
      ...previous,
      ...custom,
      toolOnly: false,
      toolUse: Boolean(custom.toolUse),
      finalAnswerParts: custom.finalAnswerParts,
      live: Boolean(previous.live || custom.live),
      ...(previous.turnStartedAt ? { turnStartedAt: previous.turnStartedAt } : {}),
      ...((answerAt || previous.answerAt) ? { answerAt: answerAt || previous.answerAt } : {}),
    };
  }
  if (before) releaseRow(false);
  else finishRow();
  return { output, boundary: { assistant, trailing, earlierText: earlier.join("\n"), earlierSource, turnStartedAt } };
}

function withActions(message: TranscriptMessage, turnActions: MessageCustom["turnActions"]) {
  return { ...message, metadata: { ...message.metadata, custom: { ...message.metadata.custom, turnActions } } };
}

function visiblePart(part: MessagePart) {
  return part.type !== "text" || Boolean(safeText(part.text));
}

function copyText(message: TranscriptMessage) {
  const copy = message.metadata.custom.copyText;
  return typeof copy === "string" ? copy : contentText(message.content.filter((part) => part.type === "text"));
}
