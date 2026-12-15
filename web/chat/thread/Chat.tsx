import { useTranslation } from "react-i18next";
import "./thread.css";
import { memo } from "react";
import { useMemo } from "react";
import { useRef } from "react";
import { useExternalStoreRuntime } from "@assistant-ui/react";
import type { AppendMessage, ThreadMessage } from "@assistant-ui/react";
import { AssistantRuntimeProvider } from "@assistant-ui/react";
import { transcriptSnapshot } from "../../workbench/subscription/transcript-snapshot.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { useWorkbenchStore } from "../../workbench/subscription/use-workbench-store.ts";
import type { ChatActions } from "./chat-actions-types.ts";
import { threadMessages } from "../conversation/messages/thread-messages.ts";
import type { TranscriptMessage } from "../conversation/conversation-types.ts";
import type { TerminalTask } from "../background-tasks/background-task-types.ts";
import { prepareConversation } from "../conversation/prepare-conversation.ts";
import { reuseUnchangedMessages } from "../conversation/reuse-unchanged-messages.ts";
import { isBusy } from "../conversation/is-busy.ts";
import { contentText } from "../conversation/content-text.ts";
import { extensionUiInitializing } from "./extension-ui-initializing.ts";
import { ChatSurface } from "./ChatSurface.tsx";
/** Chat region: projects the selected session's conversation from the fields it selects and hosts the assistant-ui runtime. */
type ChatProps = { actions: ChatActions; onViewTerminal: (sessionId: string, task: TerminalTask) => void; onOpenSettings: (section: string) => void };

function Chat({ actions, onViewTerminal, onOpenSettings }: ChatProps) {
  const { t } = useTranslation();
  const store = useWorkbenchStore();
  const selectedSessionId = useWorkbench((state) => state.selectedSessionId);
  const streamId = useWorkbench((state) => state.session.streamId);
  const conversationMessages = useWorkbench((state) => transcriptSnapshot(state)?.messages);
  const conversationSessionId = useWorkbench((state) => transcriptSnapshot(state)?.sessionId);
  const conversationOperation = useWorkbench((state) => state.session.snapshot?.operation);
  const conversationReceiving = useWorkbench((state) => state.session.snapshot?.receivingUserText);
  const localMessages = useWorkbench((state) => state.session.localMessages);
  const conversationEntryIds = useWorkbench((state) => transcriptSnapshot(state)?.messageEntryIds);
  const conversationHistoryBefore = useWorkbench((state) => transcriptSnapshot(state)?.historyBefore);
  const conversationHistoryForkBefore = useWorkbench((state) => transcriptSnapshot(state)?.historyForkBefore);
  const conversationNotifications = useWorkbench((state) => state.session.extensionUi?.notifications);
  const conversationHiddenThinkingLabel = useWorkbench((state) => state.session.extensionUi?.hiddenThinkingLabel);
  const conversationRenderEntries = useWorkbench((state) => state.session.extensionUiRender?.entries);
  const conversationRenderMessages = useWorkbench((state) => state.session.extensionUiRender?.messages);
  const conversationRenderStreaming = useWorkbench((state) => state.session.extensionUiRender?.streaming);
  const conversationRenderHiddenThinkingLabel = useWorkbench((state) => state.session.extensionUiRender?.hiddenThinkingLabel);
  const toolRuns = useWorkbench((state) => state.session.toolRuns);
  const toolContents = useWorkbench((state) => state.session.cachedDisplay?.toolContents ?? state.session.toolContents);
  const streams = useWorkbench((state) => state.session.streams);
  const operations = useWorkbench((state) => state.session.operations);
  const nativeFeedback = useWorkbench((state) => state.session.nativeFeedback);
  const running = useWorkbench(isBusy);
  const uiLoading = useWorkbench(extensionUiInitializing);
  const sending = useWorkbench((state) => state.session.pending.has("sending"));
  const readOnly = useWorkbench((state) => state.archive.some((group) => group.sessions.some((row) => row.sessionId === state.selectedSessionId)));
  const owner = useMemo(() => ({ selectedSessionId, streamId, conversationSessionId }), [selectedSessionId, streamId, conversationSessionId]);
  const history = useMemo(() => ({
    selectedSessionId,
    running,
    session: {
      streamId,
      snapshot: { messages: conversationMessages, sessionId: conversationSessionId, operation: conversationOperation, receivingUserText: conversationReceiving, messageEntryIds: conversationEntryIds, historyBefore: conversationHistoryBefore, historyForkBefore: conversationHistoryForkBefore },
      extensionUi: { notifications: conversationNotifications, hiddenThinkingLabel: conversationHiddenThinkingLabel },
      extensionUiRender: { entries: conversationRenderEntries, messages: conversationRenderMessages, hiddenThinkingLabel: conversationRenderHiddenThinkingLabel },
      toolRuns,
      toolContents,
      nativeFeedback,
      localMessages,
    },
  }), [conversationOperation, conversationReceiving, localMessages, selectedSessionId, running, streamId, conversationMessages, conversationSessionId, conversationEntryIds, conversationHistoryBefore, conversationHistoryForkBefore, conversationNotifications, conversationHiddenThinkingLabel, conversationRenderEntries, conversationRenderMessages, conversationRenderHiddenThinkingLabel, toolRuns, toolContents, nativeFeedback]);
  // Keep just the last flat array; a stream delta resumes its boundary without storing a second copy of the prefix.
  const projected = useRef<{
    owner: typeof owner;
    history: typeof history;
    projectTail: ReturnType<typeof prepareConversation>["projectTail"];
    prefixLength: number;
    messages: TranscriptMessage[];
  } | null>(null);
  const messages = useMemo(() => {
    const previous = projected.current?.owner === owner ? projected.current : null;
    const live = { streams, operations, extensionUiRender: { streaming: conversationRenderStreaming } };
    if (previous?.history === history) {
      const messages = reuseUnchangedMessages(previous.messages, previous.projectTail(live), previous.prefixLength);
      projected.current = { ...previous, messages };
      return messages;
    }
    const { prefix, projectTail } = prepareConversation(history);
    const messages = reuseUnchangedMessages(previous?.messages ?? [], prefix.concat(projectTail(live)));
    projected.current = { owner, history, projectTail, prefixLength: prefix.length, messages };
    return messages;
  }, [owner, history, streams, operations, conversationRenderStreaming]);
  const adapter = useMemo(() => ({
    messages: threadMessages(messages),
    isRunning: running,
    // assistant-ui disables the composer input with the thread. A woken session's plugin UI initializes after the wake;
    // disabling then would drop the focus (and a phone's keyboard), so only sending waits for it.
    isDisabled: readOnly || !selectedSessionId,
    isSendDisabled: readOnly || sending || !selectedSessionId || uiLoading,
    // Only the form submits from this UI; Input's native send shortcuts are off. Reads the store when called.
    onNew: async (message: AppendMessage) => {
      const text = contentText(message.content);
      const state = store.getSnapshot();
      if (!text.trim() || state.session.pending.has("sending") || !state.selectedSessionId || extensionUiInitializing(state) || readOnly) return;
      const admitted = await actions.sendMessage(text, { queue: state.queue || "steer", mode: "auto", attachments: state.attachments, references: state.references });
      if (!admitted) throw new Error(t("chat.send.failed"));
    },
    onCancel: async () => { await actions.cancelOperation(); },
    onRefetchThread: async () => { await actions.reconnect(); },
    unstable_capabilities: { copy: false },
  }), [actions, store, messages, running, selectedSessionId, uiLoading, sending, readOnly, t]);
  const runtime = useExternalStoreRuntime<ThreadMessage>(adapter);
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ChatSurface actions={actions} messageCount={messages.length} onViewTerminal={onViewTerminal} onOpenSettings={onOpenSettings} />
    </AssistantRuntimeProvider>
  );
}
export default memo(Chat);
