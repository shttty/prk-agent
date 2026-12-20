import { useTranslation } from "react-i18next";
import "../composer/composer.css";
import "../transcript/transcript.css";
import { useState, useRef, useCallback, useLayoutEffect, useEffect, useEffectEvent } from "react";
import { Box, Group, Text, Button, Stack, Loader } from "@mantine/core";
import { MonitorActivity } from "../../monitor/panel/MonitorActivity.tsx";
import { selectedText } from "../transcript/messages/quotes/selected-text.ts";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { useAui, useAuiState } from "@assistant-ui/react";
import { ThreadPrimitive } from "@assistant-ui/react";
import { transcriptSnapshot } from "../../workbench/subscription/transcript-snapshot.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { ExtensionRegion } from "../extension-ui/ExtensionRegion.tsx";
import { ExtensionToasts } from "../extension-ui/ExtensionToasts.tsx";
import { ImageViewerProvider } from "../transcript/image-viewer/ImageViewerProvider.tsx";
import { TranscriptList } from "../transcript/TranscriptList.tsx";
import { PresentationContext } from "../transcript/presentation-context.ts";
import { usePresentationValue } from "../transcript/use-presentation-value.ts";
import { lastOperationOutcome } from "../transcript/last-operation-outcome.ts";
import { preserveDisclosure as preserveDisclosureBody } from "../transcript/preserve-disclosure.ts";
import { anchorDisclosure as anchorDisclosureBody } from "../transcript/anchor-disclosure.ts";
import { notifyTranscriptChange as notifyTranscriptChangeBody } from "../transcript/notify-transcript-change.ts";
import { isAtTranscriptEnd } from "../transcript/is-at-transcript-end.ts";
import { followTranscript as followTranscriptBody } from "../transcript/follow-transcript.ts";
import { sessionHistoryLoading } from "./session-history-loading.ts";
import { restoreScroll as restoreScrollBody } from "../transcript/restore-scroll.ts";
import { saveScroll as saveScrollBody } from "../transcript/save-scroll.ts";
import { noteScrollIntent as noteScrollIntentBody } from "../transcript/note-scroll-intent.ts";
import { revealKernelCell as moveToKernelCell } from "../transcript/tool-calls/kernel-cell/reveal-kernel-cell.ts";
import { SearchMatchContext } from "../transcript/search-match-context.ts";
import { useTranscriptSearch } from "../transcript/use-transcript-search.ts";
import { TranscriptSearch } from "../transcript/TranscriptSearch.tsx";
import { ComposerFeedback } from "../composer/ComposerFeedback.tsx";
import { ComposerDock } from "../composer/ComposerDock.tsx";
import { QuoteSelection } from "../transcript/messages/quotes/QuoteSelection.tsx";
import { ModelCatalogAlert } from "../composer/meta/ModelCatalogAlert.tsx";
import { SendStatus } from "../composer/SendStatus.tsx";
import { useBusy } from "../composer/use-busy.ts";
import { useHistoryPagination } from "../transcript/use-history-pagination.ts";
import { TurnNavigator } from "../transcript/turn-navigator/TurnNavigator.tsx";
import type { TurnJumpGuard } from "../transcript/turn-navigator/turn-navigator-types.ts";
import type { UIEvent } from "react";
import type { ChatActions } from "./chat-actions-types.ts";
import type { TerminalTask } from "../background-tasks/background-task-types.ts";
import type { KernelEvent } from "../conversation/conversation-types.ts";
import type { PendingDisclosure, RevealOptions, ScrollIntent, TranscriptListHandle } from "../transcript/scroll-types.ts";
import { projectedMessage } from "../conversation/messages/projected-message.ts";
import { lastNotifiableEntry } from "../conversation/history/last-notifiable-entry.ts";
import { BackgroundTasks } from "../background-tasks/BackgroundTasks.tsx";
const DOCUMENT_INTENTS = ["keydown", "pointerup", "pointercancel"];
/**
 * The chat column: transcript (scroll restore/follow, search, plugin header/footer) and the composer row. It reads
 * only transcript fields; the composer row's parts subscribe to their own, so typing never re-renders it.
 */
type ChatSurfaceProps = { actions: ChatActions; messageCount: number; onViewTerminal: (sessionId: string, task: TerminalTask) => void; onOpenSettings: (section: string) => void };

export function ChatSurface({ actions, messageCount, onViewTerminal, onOpenSettings }: ChatSurfaceProps) {
  const { t } = useTranslation();
  const aui = useAui();
  const renderedMessageCount = useAuiState(({ thread: { messages } }) => {
    // assistant-ui adds its own pending assistant row; it is not part of the projected message count.
    const tail = messages.at(-1);
    return messages.length - (tail?.role === "assistant" && tail.metadata.isOptimistic ? 1 : 0);
  });
  const streamId = useWorkbench((state) => state.session.streamId);
  const presentationRevision = useWorkbench((state) => state.session.presentationRevision);
  const snapshotSessionId = useWorkbench((state) => transcriptSnapshot(state)?.sessionId);
  const savedPresentation = useWorkbench((state) => state.presentation);
  const historyLoading = useWorkbench(sessionHistoryLoading);
  const archived = useWorkbench((state) => state.archive.some((group) => group.sessions.some((row) => row.sessionId === state.selectedSessionId)));
  const historyEntryIds = useWorkbench((state) => transcriptSnapshot(state)?.messageEntryIds);
  const historyEnd = historyEntryIds?.at(-1);
  const notifiableEntry = useWorkbench((state) => lastNotifiableEntry(transcriptSnapshot(state)));
  const operation = useWorkbench((state) => state.session.snapshot?.operation);
  const recentOperations = useWorkbench((state) => state.session.snapshot?.recentOperations);
  const { busy } = useBusy();
  const outcome = lastOperationOutcome({ operation, recentOperations }, busy);
  const [restoredSession, setRestoredSession] = useState<string>();
  const scrollReady = snapshotSessionId !== undefined && restoredSession === snapshotSessionId;
  const previousEndRef = useRef<{ sessionId: string; entryId: string } | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<TranscriptListHandle>(null);
  const pin = useCallback(() => listRef.current?.pin(), []);
  const beforePrepend = useCallback(() => listRef.current?.beforePrepend(), []);
  const messagesRef = useRef<HTMLDivElement>(null);
  const composerOverlaysRef = useRef<HTMLDivElement>(null);
  const restoringScrollRef = useRef(false);
  const turnJumpRef = useRef<TurnJumpGuard>({ active: false, cancel: () => {} });
  const lastScrollTopRef = useRef(0);
  const followRef = useRef(true);
  const [followOutput, setFollowOutput] = useState(true);
  const setFollowing = useCallback((next: boolean) => { followRef.current = next; setFollowOutput(next); }, []);
  const scrollIntentRef = useRef<ScrollIntent>({ touchY: null, scrollbar: false });
  const disclosureRef = useRef<PendingDisclosure | null>(null);
  const [disclosureRevision, setDisclosureRevision] = useState(0);
  const [newMessages, setNewMessages] = useState(false);
  const [awayFromBottom, setAwayFromBottom] = useState(false);
  const preserveDisclosure = useCallback((node: Element | null, top?: number) => { return preserveDisclosureBody({ viewportRef, disclosureRef, setDisclosureRevision, setFollowOutput: setFollowing }, node, top); }, [setFollowing]);
  const revealMessage = useCallback((id: string, options?: RevealOptions) => {
    const viewport = viewportRef.current;
    setFollowing(false);
    const revealed = listRef.current?.revealMessage(id, { ...options, onReveal: () => {
      options?.onReveal?.();
      if (!viewport) return;
      lastScrollTopRef.current = viewport.scrollTop;
      setAwayFromBottom(!isAtTranscriptEnd(viewport));
    } }) ?? false;
    if (viewport) lastScrollTopRef.current = viewport.scrollTop;
    return revealed;
  }, [setFollowing]);
  const revealKernelCell = useCallback((event: { preventDefault: () => void }, cell: KernelEvent) => {
    moveToKernelCell(event, cell, aui.thread().getState().messages.map(projectedMessage), revealMessage);
  }, [aui, revealMessage]);
  const [source, setSource] = useState<{ sessionId: string; entryId: string }>();
  const revealSource = useCallback(async (sessionId: string, entryId?: string) => {
    if (sessionId !== snapshotSessionId && !await actions.selectSession(sessionId)) {
      actions.setNotice(t("chat.surface.unavailable"), "warning");
      return;
    }
    if (entryId) setSource({ sessionId, entryId });
  }, [actions, snapshotSessionId, t]);
  const presentationValue = usePresentationValue({ actions, preserveDisclosure, revealKernelCell, revealSource });
  useLayoutEffect(() => { return anchorDisclosureBody({ listRef, disclosureRef, viewportRef, lastScrollTopRef, setAwayFromBottom }); }, [disclosureRevision]);
  const history = useHistoryPagination({ actions, beforePrepend, setFollowing, scrollReady });
  const { loadMore, page: { error: historyError } } = history;
  const loadAtTop = useCallback((viewport: HTMLElement) => {
    if (viewport && viewport.scrollTop <= 24 && !restoringScrollRef.current && !turnJumpRef.current.active && !historyError) void loadMore();
  }, [historyError, loadMore]);
  const noteScrollIntent = useCallback((event: Event | UIEvent) => noteScrollIntentBody({ viewportRef, intentRef: scrollIntentRef, setFollowOutput: setFollowing, onUpAtTop: loadAtTop }, event), [setFollowing, loadAtTop]);
  // Keyboard scrolling can start with focus on the page body; a scrollbar drag can end outside the viewport.
  useEffect(() => {
    for (const type of DOCUMENT_INTENTS) document.addEventListener(type, noteScrollIntent, true);
    return () => { for (const type of DOCUMENT_INTENTS) document.removeEventListener(type, noteScrollIntent, true); };
  }, [noteScrollIntent]);
  const searchModel = useTranscriptSearch({ actions, revealMessage, setFollowing, viewportRef, streamId, sessionId: snapshotSessionId, historyEnd, historyRevision: history.revision });
  const { searchOpen, open: findCurrentPage, searchMatches, searchIndex } = searchModel;
  const mayFollow = useCallback(() => scrollReady && followRef.current && !searchOpen && !disclosureRef.current, [scrollReady, searchOpen]);
  const notifyTranscriptChange = useEffectEvent(() => notifyTranscriptChangeBody({ sessionId: snapshotSessionId, historyEntryIds, entryId: notifiableEntry, previousEndRef, scrollReady, following: followRef.current && !searchOpen, viewportRef, setNewMessages }));
  useLayoutEffect(() => { notifyTranscriptChange(); }, [snapshotSessionId, notifiableEntry, scrollReady]);
  const restoreScroll = useEffectEvent(() => restoreScrollBody({ viewportRef, listRef, sessionId: snapshotSessionId, savedPresentation, scrollReady, renderedMessageCount, messageCount, restoringScrollRef, lastScrollTopRef, setFollowOutput: setFollowing, setRestoredSession, setAwayFromBottom }));
  useLayoutEffect(() => restoreScroll(), [messageCount, renderedMessageCount, scrollReady, snapshotSessionId]);
  useLayoutEffect(() => followTranscriptBody({ pin, viewportRef, messagesRef, composerOverlays: composerOverlaysRef.current, scrollReady, followRef, searchOpen, disclosureRef, lastScrollTopRef, setAwayFromBottom, setNewMessages }), [pin, scrollReady, followOutput, searchOpen]);
  useLayoutEffect(() => () => actions.flushScroll(), [actions]);
  const saveScroll = useCallback((event: UIEvent<HTMLElement>) => { return saveScrollBody({ scrollReady, restoringScrollRef, disclosureRef, lastScrollTopRef, intentRef: scrollIntentRef, setFollowOutput: setFollowing, setAwayFromBottom, setNewMessages, actions }, event); }, [actions, scrollReady, setFollowing]);
  // Sending or clicking Jump-to-bottom follows the transcript to the end, including incoming SDK bubbles.
  const followLatest = useCallback(() => {
    turnJumpRef.current.cancel();
    setFollowing(true);
    setNewMessages(false);
    const viewport = viewportRef.current;
    if (viewport) {
      pin();
      lastScrollTopRef.current = viewport.scrollTop;
      setAwayFromBottom(!isAtTranscriptEnd(viewport));
    }
  }, [pin, setFollowing]);
  return (
    <PresentationContext.Provider value={presentationValue}>
      <MonitorActivity />
      <Box className="pi-chat">
        <ThreadPrimitive.Root className="pi-thread">
          {!archived && <QuoteSelection key={snapshotSessionId} actions={actions} />}
          <ExtensionRegion actions={actions} placement="header" />
          <ExtensionToasts />
          <TranscriptSearch model={searchModel} />
          <div className="pi-transcript-stage">
            <div id="transcript" ref={viewportRef} className="pi-transcript transcript" onScroll={(event) => { saveScroll(event); loadAtTop(event.currentTarget); }}
            onWheel={noteScrollIntent} onTouchStart={noteScrollIntent} onTouchMove={noteScrollIntent} onPointerDown={noteScrollIntent}>
            <Stack id="messages" ref={messagesRef} className="pi-messages messages" gap={8} onCopy={event => {
              const selection = window.getSelection();
              if (!selection || selection.isCollapsed) return;
              const text = selectedText(selection);
              if (text === selection.toString()) return;
              event.preventDefault();
              event.clipboardData.setData("text/plain", text);
            }}>
              <SearchMatchContext.Provider value={searchMatches[searchIndex] ?? null}>
                <ImageViewerProvider identity={`${snapshotSessionId}:${streamId}:${presentationRevision}`}>
                  <TranscriptList key={snapshotSessionId} ref={listRef} viewportRef={viewportRef} history={history} following={scrollReady && followOutput && !searchOpen} mayFollow={mayFollow} />
                </ImageViewerProvider>
              </SearchMatchContext.Provider>
              {outcome ? <InlineAlert className={`pi-operation-outcome${outcome.status === "cancelled" || outcome.status === "canceled" ? "" : " is-error"}`} color={outcome.status === "cancelled" || outcome.status === "canceled" ? "gray" : "red"} role="status" data-status={outcome.status}>{outcome.text}</InlineAlert> : null}
              <ThreadPrimitive.Empty>
                {historyLoading
                  ? <Group id="history-loading" className="pi-messages-empty messages-empty" justify="center" gap={8} c="dimmed"><Loader size="xs" color="gray" /><Text size="sm" c="dimmed">{t("chat.surface.loading")}</Text></Group>
                  : <Text className="pi-messages-empty messages-empty" c="dimmed" ta="center">{t("chat.surface.empty")}</Text>}
              </ThreadPrimitive.Empty>
            </Stack>
            </div>
            <TurnNavigator source={source} clearSource={setSource} actions={actions} viewportRef={viewportRef} listRef={listRef} revealMessage={revealMessage} setFollowing={setFollowing} scrollReady={scrollReady} sessionId={snapshotSessionId} streamId={streamId} messageCount={renderedMessageCount} historyRevision={history.revision} turnJumpRef={turnJumpRef} />
          </div>
          <Box className="pi-composer-wrap">
            <ComposerFeedback ref={composerOverlaysRef} actions={actions} sessionId={snapshotSessionId} archived={archived}
              showJump={scrollReady && awayFromBottom} newMessages={newMessages} onJump={followLatest}>
              {snapshotSessionId && <BackgroundTasks key={snapshotSessionId} sessionId={snapshotSessionId} actions={actions} onViewTerminal={onViewTerminal} onRevealKernel={revealKernelCell} />}
            </ComposerFeedback>
            {archived ? <Button id="find-current-page" size="compact-sm" variant="subtle" onClick={findCurrentPage}>{t("chat.surface.find")}</Button> : <>
              <ComposerDock key={presentationValue.sessionId} actions={actions} onFindInPage={findCurrentPage} onSend={followLatest} onOpenSettings={onOpenSettings} />
              <SendStatus />
              <ModelCatalogAlert />
            </>}
          </Box>
          <ExtensionRegion actions={actions} placement="footer" />
        </ThreadPrimitive.Root>
      </Box>
    </PresentationContext.Provider>
  );
}
