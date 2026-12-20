import { useTranslation } from "react-i18next";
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
import { MarkdownPart } from "./messages/MarkdownPart.tsx";
import { UserMarkdownPart } from "./messages/UserMarkdownPart.tsx";
import { ToolPart } from "./tool-calls/ToolPart.tsx";
import { ThinkingPart } from "./reasoning/ThinkingPart.tsx";
import { TurnContext } from "./turns/turn-context.ts";
import { transcriptVisibility } from "./transcript-visibility.ts";
import { turnGrouping } from "./turns/turn-grouping.ts";
import { TurnGroup } from "./turns/TurnGroup.tsx";
import { MessageActions } from "./messages/MessageActions.tsx";
import { SourceNumbers } from "./messages/quotes/SourceNumbers.tsx";
import { PeerMessageHeader } from "./messages/peer/PeerMessageHeader.tsx";
import { PeerTextPart } from "./messages/peer/PeerTextPart.tsx";
import { PeerResultReport } from "./messages/peer/PeerResultReport.tsx";
import { PeerFailureReport } from "./messages/peer/PeerFailureReport.tsx";
import type { MessagePart, TranscriptMessage } from "../conversation/conversation-types.ts";
import { hideOptimisticAssistant } from "../conversation/messages/hide-optimistic-assistant.ts";
import { SearchMatchContext } from "./search-match-context.ts";
const HiddenPart = () => null;
export function MessageView({ message }: { message: TranscriptMessage }) {
  const { t } = useTranslation();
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
  const hasObjects = message.role === "user" && !peer && Boolean(custom.attachments?.length || custom.references?.length);
  const groupParts = useCallback((parts: readonly MessagePart[]) => {
    // Ordinary sends have one text part, even when the entire message consists of objects.
    if (hasObjects) return [{ groupKey: undefined, indices: [0] }];
    // Keep the group mounted when the first tool follows a thought, so focus and selection survive.
    const groups = turnGrouping(parts, foldMode, { foldBefore, showThinking, showText });
    for (const group of groups) {
      const first = group.indices[0];
      if (group.groupKey?.startsWith("steps:") || (!group.groupKey && first !== undefined && parts[first]?.type === "reasoning")) {
        group.groupKey = groupThinking ? "steps" : "expanded";
      }
    }
    return groups;
  }, [foldBefore, foldMode, showThinking, showText, groupThinking, hasObjects]);
  // assistant-ui appends an empty running assistant when the last row is not an assistant; suppress it
  // when a real assistant turn is already running or the tail row is an unaccepted local send.
  const duplicatePlaceholder = useAuiState((value) => hideOptimisticAssistant(message, value.thread.messages));
  if (duplicatePlaceholder) return null;
  if (custom.memoryNotice) return <MessagePrimitive.Root className={`message-row pi-message pi-message-system system${matchClass}`} data-message-id={message.id}>
    <MemoryNotice notice={custom.memoryNotice} />
  </MessagePrimitive.Root>;
  if (custom.terminalEvents) return <MessagePrimitive.Root className={`message-row pi-message pi-message-system system${matchClass}`} data-message-id={message.id}>
    {custom.terminalEvents.map((event, index) => <NoteAccordion key={index} className="pi-terminal-event" data-kind={event.kind} data-terminal={event.result.name} title={t("transcript.message.terminal", { name: event.result.name, status: event.kind === "quiet" ? t("transcript.message.quiet", { count: Math.round((event.quiet_ms ?? 0) / 1000) }) : event.kind === "exit" ? t("transcript.message.exited") : event.result.status === "killed" ? t("transcript.message.killed") : t("transcript.message.ended", { code: String(event.result.exit_code) }) })}>
      <Code block className="pi-terminal-event-json">{JSON.stringify(event.result, null, 2)}</Code>
    </NoteAccordion>)}
  </MessagePrimitive.Root>;
  if (custom.kernelEvent) return <MessagePrimitive.Root className={`message-row pi-message pi-message-system system${matchClass}`} data-message-id={message.id}>
    <Text component="a" size="xs" c="dimmed" href={`#kernel-cell-${custom.kernelEvent.cellId}`} data-kind="kernel-event" data-event-kind={custom.kernelEvent.kind} data-event-id={custom.kernelEvent.eventId} data-cell-id={custom.kernelEvent.cellId} data-tool-call-id={custom.kernelEvent.toolCallId} onClick={(event) => { if (custom.kernelEvent) presentationContext?.revealKernelCell(event, custom.kernelEvent); }}>
      {custom.kernelEvent.kind === "checkpoint" ? t("transcript.message.checkpoint", { step: String(custom.kernelEvent.step) }) : t("transcript.message.finished", { outcome: String(custom.kernelEvent.outcome) })}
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
      aria-label={custom.nativeFeedback ? t("transcript.message.native") : peer ? t("transcript.message.peer") : message.role === "user" ? t("transcript.message.user") : message.role === "assistant" ? t("transcript.message.assistant") : t("transcript.message.system")}
    >
      <Box className="message-body pi-message-body" tabIndex={message.role === "user" && !peer && !custom.pending && custom.copyText ? 0 : undefined}>
        {peer ? <PeerMessageHeader peer={peer} raw={custom.copyText} /> : null}
        {report?.kind === "result" ? <PeerResultReport report={report} messageId={message.id} /> : null}
        {report?.kind === "failure" ? <PeerFailureReport report={report} /> : null}
        <TurnContext.Provider value={message}>
          {!custom.extensionNode && report?.kind !== "result" && report?.kind !== "failure" ? <MessagePrimitive.Unstable_PartsGrouped groupingFunction={groupParts} components={{ Text: textComponent, Reasoning: showThinking ? ThinkingPart : HiddenPart, tools: { Fallback: ToolPart }, Group: TurnGroup }} /> : null}
        </TurnContext.Provider>
        {custom.extensionNode ? <ExtensionNode node={custom.extensionNode} onAction={(args) => { if (presentationContext?.actions?.extensionUiAction) void presentationContext.actions.extensionUiAction("component", args); }} /> : null}
        {custom.entrySessionId && <SourceNumbers message={message} />}
        {incomplete ? <Text className="message-status pi-message-status is-error" size="xs">{t("transcript.message.incomplete")}</Text> : null}
        {streaming && !custom.extensionNode && !custom.nativeFeedback ? <WaitingDots /> : null}
      </Box>
      {actions && peer?.report.kind !== "status" && (custom.sendState || (!custom.pending && (message.role === "user" || (message.role === "assistant" && showText && !custom.nativeFeedback)))) ? <MessageActions messageId={message.id} role={message.role} custom={custom} content={message.content} actions={actions} /> : null}
    </MessagePrimitive.Root>
  );
}

function WaitingDots() {
  const waiting = useWorkbench((state) => {
    const stage = currentRunStage(state)?.stage;
    return stage === "waiting" || stage === "thinking" || stage === "output";
  });
  const latest = useAuiState(({ thread, message }) => message.metadata.isOptimistic || thread.messages.findLast((row) =>
    row.role === "assistant" && !row.metadata.isOptimistic && row.status?.type === "running")?.id === message.id);
  return waiting && latest ? <Loader className="pi-waiting-dots" type="dots" size={20} color="var(--pi-muted)" aria-hidden="true" /> : null;
}
