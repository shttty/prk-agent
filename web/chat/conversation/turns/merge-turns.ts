import { safeText } from "../../../workbench/payloads/safe-text.js";
import { hasRunningTool } from "../tools/has-running-tool.ts";
import { mergedStatus } from "../tools/merged-status.ts";
import { contentText } from "../content-text.ts";
import type { MessagePart, MessageStatus, TranscriptMessage } from "../conversation-types.ts";

type TurnBoundary = {
  assistant?: TranscriptMessage;
  heldNotices: TranscriptMessage[];
  turnOpen: boolean;
  turnStartedAt?: number;
};
/**
 * Presentation only: consecutive assistant messages (text, tool calls, tool
 * results) between two user or system messages render as one assistant turn.
 * The turn keeps the SDK timestamps of its user message and final answer so the
 * process summary can show real elapsed time instead of an estimate.
 */
export function mergeTurns(messages: TranscriptMessage[], before?: TurnBoundary) {
  const output: TranscriptMessage[] = [];
  let assistant = before?.assistant;
  let turnOpen = before?.turnOpen ?? false;
  let turnStartedAt = before?.turnStartedAt;
  // Notices raised while a turn continues render after it instead of splitting its fold.
  const heldNotices = before?.heldNotices.slice() ?? [];
  let copies: string[] | undefined;
  const finishTurn = () => {
    if (assistant && copies) {
      assistant.metadata.custom.copyText = copies.filter(Boolean).join("\n");
      if (!assistant.content.length) assistant.content.push({ type: "text", text: "" });
      copies = undefined;
    }
  };
  const releaseTurn = () => {
    finishTurn();
    if (assistant) output.push(assistant);
    assistant = undefined;
    output.push(...heldNotices);
    heldNotices.length = 0;
  };
  for (const message of messages) {
    const custom = message.metadata.custom;
    if (custom.extensionNotification && turnOpen) {
      heldNotices.push(message);
      continue;
    }
    turnOpen = message.role === "assistant" && Boolean(custom.toolOnly || custom.toolUse);
    if (message.role !== "assistant") {
      releaseTurn();
      if (message.role === "user") turnStartedAt = custom.sdkTimestamp;
      output.push(message);
      continue;
    }
    const answerAt = custom.toolOnly ? undefined : custom.sdkTimestamp;
    // A snapshot message can already hold a tool call whose live run has not ended.
    const ownStatus: MessageStatus | undefined = hasRunningTool(message.content) ? { type: "running" } : message.status;
    if (!assistant || custom.extensionNode || assistant.metadata.custom.extensionNode) {
      releaseTurn();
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
  finishTurn();
  return { output, boundary: { assistant, heldNotices, turnOpen, turnStartedAt } };
}

function visiblePart(part: MessagePart) {
  return part.type !== "text" || Boolean(safeText(part.text));
}

function copyText(message: TranscriptMessage) {
  const copy = message.metadata.custom.copyText;
  return typeof copy === "string" ? copy : contentText(message.content.filter((part) => part.type === "text"));
}
