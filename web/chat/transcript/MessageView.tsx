import "./messages/messages.css";
import { useCallback, useContext } from "react";
import { Box, Code, Loader, Text } from "@mantine/core";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { currentRunStage } from "../composer/run-stage/current-run-stage.ts";
import NoteAccordion from "../../design-system/note-accordion/NoteAccordion.tsx";
import { useAuiState } from "@assistant-ui/react";
import { MessagePrimitive } from "@assistant-ui/react";
import { ExtensionNode } from "../extension-ui/ExtensionNode.tsx";
import { AnsiText } from "../ansi/AnsiText.tsx";
import { MemoryNotice } from "../memory-notice/MemoryNotice.tsx";
import { PresentationContext } from "./presentation-context.ts";
import { MessageAttachments } from "./messages/MessageAttachments.tsx";
import { MarkdownPart } from "./messages/MarkdownPart.tsx";
import { UserMarkdownPart } from "./messages/UserMarkdownPart.tsx";
import { ToolPart } from "./tool-calls/ToolPart.tsx";
import { ThinkingPart } from "./reasoning/ThinkingPart.tsx";
import { TurnContext } from "./turns/turn-context.ts";
import { transcriptVisibility } from "./transcript-visibility.ts";
import { turnGrouping } from "./turns/turn-grouping.ts";
import { TurnGroup } from "./turns/TurnGroup.tsx";
import { MessageActions } from "./messages/MessageActions.tsx";
import { PeerMessageHeader } from "./messages/peer/PeerMessageHeader.tsx";
import { PeerTextPart } from "./messages/peer/PeerTextPart.tsx";
import { PeerResultReport } from "./messages/peer/PeerResultReport.tsx";
import { PeerFailureReport } from "./messages/peer/PeerFailureReport.tsx";
import type { MessagePart, TranscriptMessage } from "../conversation/conversation-types.ts";
import { hideOptimisticAssistant } from "../conversation/messages/hide-optimistic-assistant.ts";
import { SearchMatchContext } from "./search-match-context.ts";
const HiddenPart = () => null;
export function MessageView({ message }: { message: TranscriptMessage }) {
  const presentationContext = useContext(PresentationContext);
  const actions = presentationContext?.actions;
  const matchClass = useContext(SearchMatchContext) === message.id ? " pi-search-match" : "";
  const custom = message.metadata.custom;
  const peer = message?.role === "user" ? custom.peerMessage : null;
  const incomplete = message.role === "assistant" && message.status?.type === "incomplete";
  const display = presentationContext?.transcriptDisplay;
  const { showText, showThinking, foldBefore, groupThinking } = transcriptVisibility(message, display);
  const report = peer?.report;
  const textComponent = message.role === "user" ? peer ? PeerTextPart : UserMarkdownPart : showText ? MarkdownPart : HiddenPart;
  const streaming = message?.role === "assistant" && message.status?.type === "running";
  const foldMode = display?.turnFoldMode;
  const groupParts = useCallback((parts: readonly MessagePart[]) => {
    // The viewport follows contiguous work, not the fold preset. Keep its identity when the first tool follows a thought.
    const groups = turnGrouping(parts, foldMode, { foldBefore, showThinking, showText });
    for (const group of groups) {
      const first = group.indices[0];
      if (group.groupKey?.startsWith("steps:") || (!group.groupKey && first !== undefined && parts[first]?.type === "reasoning")) {
        group.groupKey = groupThinking ? "steps" : "expanded";
      }
    }
    return groups;
  }, [foldBefore, foldMode, showThinking, showText, groupThinking]);
  // assistant-ui appends an empty running assistant when the last row is not an assistant; suppress it
  // when a real assistant turn is already running or the tail row is an unaccepted local send.
  const duplicatePlaceholder = useAuiState((value) => hideOptimisticAssistant(message, value.thread.messages));
  if (duplicatePlaceholder) return null;
  if (custom.memoryNotice) return <MessagePrimitive.Root className={`message-row pi-message pi-message-system system${matchClass}`} data-message-id={message.id}>
    <MemoryNotice notice={custom.memoryNotice} />
  </MessagePrimitive.Root>;
  if (custom.terminalEvents) return <MessagePrimitive.Root className={`message-row pi-message pi-message-system system${matchClass}`} data-message-id={message.id}>
    {custom.terminalEvents.map((event, index) => <NoteAccordion key={index} className="pi-terminal-event" data-kind={event.kind} data-terminal={event.result.name} title={`终端 ${event.result.name}：${event.kind === "quiet" ? `安静了 ${Math.round((event.quiet_ms ?? 0) / 1000)}s` : event.kind === "exit" ? "shell 已退出" : event.result.status === "killed" ? "命令已终止" : `命令结束 exit ${event.result.exit_code}`}`}>
      <Code block className="pi-terminal-event-json">{JSON.stringify(event.result, null, 2)}</Code>
    </NoteAccordion>)}
  </MessagePrimitive.Root>;
  if (custom.kernelEvent) return <MessagePrimitive.Root className={`message-row pi-message pi-message-system system${matchClass}`} data-message-id={message.id}>
    <Text component="a" size="xs" c="dimmed" href={`#kernel-cell-${custom.kernelEvent.cellId}`} data-kind="kernel-event" data-event-kind={custom.kernelEvent.kind} data-event-id={custom.kernelEvent.eventId} data-cell-id={custom.kernelEvent.cellId} data-tool-call-id={custom.kernelEvent.toolCallId} onClick={(event) => { if (custom.kernelEvent) presentationContext?.revealKernelCell(event, custom.kernelEvent); }}>
      {custom.kernelEvent.kind === "checkpoint" ? `运行提醒 ${custom.kernelEvent.step}` : `执行结束 · ${custom.kernelEvent.outcome}`}
    </Text>
  </MessagePrimitive.Root>;
  if (custom.extensionNotification) {
    const notification = custom.extensionNotification;
    return <MessagePrimitive.Root className={`message-row pi-message pi-message-system system${matchClass}`} data-message-id={message.id}>
      <Text size="xs" className={`extension-ui-notification is-${notification.type}`} data-notification-id={notification.id} data-notification-type={notification.type} role={notification.type === "error" ? "alert" : "status"}><AnsiText text={notification.message} /></Text>
    </MessagePrimitive.Root>;
  }
  return (
    <MessagePrimitive.Root
      className={`message-row pi-message pi-message-${message.role} ${message.role}${peer ? " pi-message-peer" : ""}${custom.nativeFeedback ? " pi-native-interaction-card" : ""}${streaming ? " is-streaming" : ""}${matchClass}`}
      data-message-id={message.id}
      data-text-buffered={!showText ? true : undefined}
      data-entry-id={message.role === "user" ? custom.entryId : undefined}
      data-pending={custom.pending ? true : undefined}
      aria-label={custom.nativeFeedback ? "原生操作结果" : peer ? "同伴消息" : message.role === "user" ? "你" : message.role === "assistant" ? "助手" : "系统记录"}
    >
      <Box className="message-body pi-message-body">
        {peer ? <PeerMessageHeader peer={peer} raw={custom.copyText} /> : null}
        {report?.kind === "result" ? <PeerResultReport report={report} messageId={message.id} /> : null}
        {report?.kind === "failure" ? <PeerFailureReport report={report} /> : null}
        <TurnContext.Provider value={message}>
          {!custom.extensionNode && report?.kind !== "result" && report?.kind !== "failure" ? <MessagePrimitive.Unstable_PartsGrouped groupingFunction={groupParts} components={{ Text: textComponent, Reasoning: showThinking ? ThinkingPart : HiddenPart, tools: { Fallback: ToolPart }, Group: TurnGroup }} /> : null}
        </TurnContext.Provider>
        {custom.extensionNode ? <ExtensionNode node={custom.extensionNode} onAction={(args) => { if (presentationContext?.actions?.extensionUiAction) void presentationContext.actions.extensionUiAction("component", args); }} /> : null}
        {!custom.extensionNode ? <>
        <MessageAttachments attachments={custom.attachments} references={custom.references} messageId={message.id} showImages={presentationContext?.showImages !== false} />
        </> : null}
        {incomplete ? <Text className="message-status pi-message-status is-error" size="xs">生成未完成，请检查当前状态。</Text> : null}
        {streaming && !custom.extensionNode && !custom.nativeFeedback ? <WaitingDots /> : null}
      </Box>
      {actions && !custom.peerMessage && (custom.sendState || (!custom.pending && (message.role === "user" || (message.role === "assistant" && showText && !custom.nativeFeedback)))) ? <MessageActions role={message.role} custom={custom} content={message.content} actions={actions} /> : null}
    </MessagePrimitive.Root>
  );
}

function WaitingDots() {
  const waiting = useWorkbench((state) => currentRunStage(state)?.stage === "waiting");
  const latest = useAuiState(({ thread, message }) => message.metadata.isOptimistic || thread.messages.findLast((row) =>
    row.role === "assistant" && !row.metadata.isOptimistic && row.status?.type === "running")?.id === message.id);
  return waiting && latest ? <Loader className="pi-waiting-dots" type="dots" size={20} color="var(--pi-muted)" aria-hidden="true" /> : null;
}
