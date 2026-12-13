import { isPayload } from "../../payload/is-payload.ts";
import { parsePeerMessages } from "../../../../shared/session-messages/parse-peer-messages.ts";
import { PEER_MESSAGE_CUSTOM_TYPE } from "../../../../shared/session-messages/peer-message-constants.ts";
import { readPeerAddresses } from "../../../../shared/session-messages/read-peer-addresses.ts";
import { MAX_DISPLAY_CHARS, trimDisplay } from "../messages/trim-display.ts";
import { contentText } from "../content-text.ts";
import { toolId } from "../tools/tool-id.ts";
import { dateValue } from "../messages/date-value.ts";
import { messageId } from "../messages/message-id.ts";
import { sdkTimestamp } from "../messages/sdk-timestamp.ts";
import { makeTextMessage } from "../messages/make-text-message.ts";
import { attachmentView } from "../messages/attachment-view.ts";
import { readTaskInput } from "../../../../shared/task-input/read-task-input.ts";
import { extensionMessageRenderer } from "../messages/extension-message-renderer.ts";
import { makeAssistantMessage } from "../messages/make-assistant-message.ts";
import { toolPart } from "../tools/tool-part.ts";
import { thinkingPart } from "../messages/thinking-part.ts";
import { hiddenThinkingLabel } from "../messages/hidden-thinking-label.ts";
import { isKernelEvent } from "../messages/is-kernel-event.ts";
import { isMemoryNotice } from "../messages/is-memory-notice.ts";
import { isTerminalEvent } from "../messages/is-terminal-event.ts";
import type { ConversationHistory, MessageCustom, MessagePart, ToolRecord, TranscriptMessage } from "../conversation-types.ts";
import { historyEntries } from "./history-entries.ts";
import { projectPeerBody } from "../../transcript/messages/peer/project-peer-body.ts";
import { hasText } from "../../transcript/turns/has-text.ts";
export function historicalMessages(state: ConversationHistory, runs: Map<string, ToolRecord>, sessionId: string) {
  const messages = state.session.snapshot?.messages || [];
  const output: TranscriptMessage[] = [];
  const { entriesByPosition, afterLive } = historyEntries(state);
  const appendEntries = (position: number) => { for (const entry of entriesByPosition.get(position) || []) output.push(entry); };
  const placedTools = new Set<string>();
  const peerSources = new Set<string>();
  const repeated = (sender: string, source: string) => {
    const key = `${sender}:${source}`;
    if (peerSources.has(key)) return true;
    peerSources.add(key);
    return false;
  };
  const placeTool = (id: string, messageIndex: number) => {
    const key = `${sessionId}:${id}`;
    if (placedTools.has(key)) return;
    const record = runs.get(key);
    if (!record) return;
    placedTools.add(key);
    output.push(makeAssistantMessage([toolPart(record.call, record.result, record.run)], `tool-${id}`, dateValue(record.call.createdAt, messageIndex), undefined, { toolOnly: true }));
  };
  // Latest final assistant reply entry before the current message: the fork point for "rerun in a new session".
  let lastReplyEntryId = state.session.snapshot?.historyForkBefore || null;
  for (const [index, message] of messages.entries()) {
    appendEntries(index);
    if (!isPayload(message)) continue;
    // Even an empty assistant or an already placed tool result supersedes the preceding reply.
    if (message.role === "assistant" || message.role === "toolResult") {
      const previous = output.at(-1);
      if (previous?.role === "assistant") delete previous.metadata.custom.finalAnswerParts;
    }
    const entryId = state.session.snapshot?.messageEntryIds?.[index] ?? undefined;
    const id = messageId(message, index, entryId);
    if (message.role === "custom" && message.customType === "gateway-internal-notification" && message.display === false) continue;
    if (message.role === "custom" && message.customType === PEER_MESSAGE_CUSTOM_TYPE && message.display === true) {
      const peers = parsePeerMessages(contentText(message.content));
      const addresses = readPeerAddresses(message.details);
      if (peers && peers.length === addresses.length) {
        const timing = sdkTimestamp(message);
        const createdAt = new Date(timing.sdkTimestamp ?? index);
        const batchId = addresses.map(({ messageId }) => messageId).join("+");
        for (const [position, address] of addresses.entries()) {
          const peer = peers[position];
          if (!peer || repeated(address.sender, `message:${address.messageId}`)) continue;
          const { body, batch, ...envelope } = peer;
          const report = projectPeerBody(body, address.sender);
          if (report.kind === "result" && repeated(address.sender, `result:${report.resultId}`)) continue;
          // Different events can quote the same reply. Keep the event and its raw body, not a second preview.
          const quoted = report.kind === "status" && report.excerptId && repeated(address.sender, report.excerptId);
          const shown = report.kind === "text" ? body : quoted ? "" : report.summary;
          const peerMessage = { ...envelope, ...address, report, ...(batch ? { batch: { ...batch, id: batchId } } : {}) };
          output.push(makeTextMessage(trimDisplay(shown), `peer-${address.messageId}`, createdAt, "user", {
            peerMessage, copyText: body, entryId, entrySessionId: sessionId, ...timing,
          }));
        }
        continue;
      }
    }
    if (message.role === "toolResult") {
      placeTool(toolId(message, `historical-result-${index}`), index);
      continue;
    }
    if (message.role === "user") {
      const text = contentText(message.content);
      const renderer = extensionMessageRenderer(state, index);
      const sdkCustom: MessageCustom = {};
      if (renderer?.node) sdkCustom.extensionNode = renderer.node;
      const input = readTaskInput(text);
      const replacement = typeof renderer?.text === "string" && renderer.text !== text ? renderer.text : undefined;
      const shown = renderer?.node ? "" : replacement ?? input.text;
      const visible = trimDisplay(shown);
      // Original positions cannot address extension text or the truncation notice. Keep those objects at the end.
      const parts = input.parts.map((part, index) => replacement !== undefined || (part.offset ?? Infinity) - index > MAX_DISPLAY_CHARS
        ? { ...part, offset: visible.length + index } : part);
      const references = parts.filter((part) => part.type !== "browser-upload");
      if (references.length) sdkCustom.references = references;
      const attachments = parts.flatMap((part) => part.type === "browser-upload" && part.path ? [{ ...attachmentView(part.path), offset: part.offset }] : []);
      if (attachments.length) sdkCustom.attachments = attachments;
      if (typeof entryId === "string") {
        Object.assign(sdkCustom, { entryId, entrySessionId: state.session.snapshot?.sessionId, rerunText: text, ...(lastReplyEntryId ? { forkBeforeEntryId: lastReplyEntryId } : {}) });
      }
      output.push(makeTextMessage(visible, id, dateValue(message.createdAt, index), "user", { ...sdkCustom, copyText: shown, ...sdkTimestamp(message) }));
      continue;
    }
    if (message.role === "custom" && message.customType === "memory-notice") {
      output.push(makeTextMessage(contentText(message.content), id, dateValue(message.timestamp, index), "system", isMemoryNotice(message.details) ? { memoryNotice: message.details } : {}));
      continue;
    }
    if (message.role === "custom" && message.customType === "terminal-event") {
      const events = isPayload(message.details) && Array.isArray(message.details.events) ? message.details.events.filter(isTerminalEvent) : [];
      output.push(makeTextMessage(contentText(message.content), id, dateValue(message.timestamp, index), "system", { terminalEvents: events }));
      continue;
    }
    if (message.role === "custom" && message.customType === "kernel-event") {
      if (isPayload(message.details) && message.details.sessionId === sessionId && isKernelEvent(message.details)) output.push(makeTextMessage("", messageId(message, index), dateValue(message.timestamp, index), "system", { kernelEvent: message.details }));
      continue;
    }
    if (message.role === "system" || message.role === "custom") {
      const renderer = extensionMessageRenderer(state, index);
      if (message.role === "custom" && message.display === false) continue;
      const text = renderer?.node ? "" : trimDisplay(typeof renderer?.text === "string" ? renderer.text : contentText(message.content));
      if (text || renderer?.node) output.push(makeTextMessage(text, id, dateValue(message.createdAt, index), "system", renderer?.node ? { extensionNode: renderer.node } : {}));
      continue;
    }
    if (message.role !== "assistant" || !Array.isArray(message.content)) continue;
    const parts: MessagePart[] = [];
    const content = message.content.filter(isPayload);
    const renderer = extensionMessageRenderer(state, index);
    let replacedText = false;
    // A merged turn can contain text from an aborted attempt alongside a successful reply.
    const source = { entryId, ...(message.stopReason === "aborted" || message.stopReason === "error" ? { interrupted: true } : {}) };
    for (const [partIndex, part] of content.entries()) {
      if (part.type === "toolCall") {
        const id = toolId(part, `historical-call-${index}-${partIndex}`);
        const key = `${sessionId}:${id}`;
        if (placedTools.has(key)) continue;
        const record: ToolRecord = runs.get(key) || { call: part };
        parts.push(toolPart(record.call, record.result, record.run));
        placedTools.add(key);
      } else {
        if (renderer?.node) continue;
        if (part.type === "thinking") {
          const thinking = thinkingPart(part.thinking, hiddenThinkingLabel(state), part.redacted === true);
          if (thinking) parts.push(thinking);
          continue;
        }
        if (typeof renderer?.text === "string") {
          if (!replacedText && renderer.text) parts.push({ type: "text", text: trimDisplay(renderer.text), ...source });
          replacedText = true;
        } else {
          const text = contentText(part);
          if (text) parts.push({ type: "text", text: trimDisplay(text), ...source });
        }
      }
    }
    const sdkCustom: MessageCustom = {};
    if (renderer?.node) sdkCustom.extensionNode = renderer.node;
    const copyText = contentText(content.filter((part) => part.type === "text"));
    if (copyText) sdkCustom.copyText = copyText;
    if (entryId && copyText) Object.assign(sdkCustom, { entryId, entrySessionId: sessionId });
    const hasCall = content.some((part) => part.type === "toolCall");
    if (message.stopReason === "stop" && !hasCall && copyText.trim() && parts.some(hasText)) sdkCustom.finalAnswerParts = parts.length;
    if (typeof entryId === "string" && message.stopReason !== "toolUse" && !hasCall && copyText) {
      lastReplyEntryId = entryId;
      sdkCustom.forkEntryId = entryId;
      sdkCustom.forkSessionId = state.session.snapshot?.sessionId;
    }
    if (parts.length || Object.keys(sdkCustom).length) output.push(makeAssistantMessage(parts, id, dateValue(message.createdAt, index), { type: "complete", reason: "stop" }, { ...sdkCustom, ...sdkTimestamp(message), ...(message.stopReason === "toolUse" ? { toolUse: true } : {}) }));
  }
  appendEntries(messages.length);
  return { output, placedTools, afterLive };
}
