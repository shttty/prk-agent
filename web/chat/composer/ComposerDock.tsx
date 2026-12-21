import { useBackToClose } from "../../design-system/overlay/use-back-to-close.ts";
import { memo } from "react";
import { useState } from "react";
import { useRef } from "react";
import { useCallback } from "react";
import { useLayoutEffect } from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { safeText } from "../../workbench/payloads/safe-text.js";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { messageRoute } from "../../workbench/store/messages/message-route.ts";
import { settingsCommandSection } from "./commands/settings-command-section.ts";
import { extensionUiInitializing } from "../thread/extension-ui-initializing.ts";
import { isResumableSession } from "../conversation/is-resumable-session.ts";
import { referenceState } from "./reference-state.ts";
import { searchSessionReferences } from "./references/search-session-references.ts";
import { CommandHelpModal } from "./CommandHelpModal.tsx";
import { ShortcutsModal } from "./ShortcutsModal.tsx";
import { resetExtensionIndex as resetExtensionIndexBody } from "./reset-extension-index.ts";
import { revealExtensionSelection as revealExtensionSelectionBody } from "./reveal-extension-selection.ts";
import { resetReferenceIndex as resetReferenceIndexBody } from "./reset-reference-index.ts";
import { revealReferenceSelection as revealReferenceSelectionBody } from "./reveal-reference-selection.ts";
import { loadExtensionCompletion as loadExtensionCompletionBody } from "./load-extension-completion.ts";
import { loadReferenceCandidates as loadReferenceCandidatesBody } from "./load-reference-candidates.ts";
import { applyExtensionCompletion as applyExtensionCompletionBody } from "./apply-extension-completion.ts";
import { selectCandidate as selectCandidateBody } from "./select-command.ts";
import { selectReference as selectReferenceBody } from "./select-reference.ts";
import { sendDraft as sendDraftBody } from "./send-draft.ts";
import { submitDraft as submitDraftBody } from "./submit-draft.ts";
import { setComposerValue as setComposerValueBody } from "./set-composer-value.ts";
import { recallPrompt as recallPromptBody } from "./recall-prompt.ts";
import { handleInputKeyDown as handleInputKeyDownBody } from "./handle-input-key-down.ts";
import { useComposerDialogs } from "./use-composer-dialogs.ts";
import { useComposerAttachments } from "./use-composer-attachments.ts";
import { useCommandMenu } from "./use-command-menu.ts";
import { composerMode } from "./composer-mode.ts";
import { usePromptHistory } from "./use-prompt-recall.ts";
import { useBusy } from "./use-busy.ts";
import { Composer } from "./Composer.tsx";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import type { ComposerModel } from "./composer-model-types.ts";
import type { ComposerCommand, ExtensionCompletion, ExtensionCompletionItem, QueueMode, ReferenceCandidateView } from "./composer-types.ts";
import { unpackDraft } from "../../workbench/store/drafts/unpack-draft.ts";
import type { FormEvent, KeyboardEvent } from "react";
/**
 * Composer region: owns the draft and everything that follows it (command, reference and plugin completion menus,
 * prompt recall, attachments, sending). It subscribes to its own store fields, so typing re-renders only this region.
 * `onFindInPage` opens the transcript search; `onSend` lets the transcript follow the message being sent.
 */
type ComposerDockProps = { actions: ChatActions; onFindInPage: () => void; onSend: () => void; onOpenSettings: (section: string) => void };

export const ComposerDock = memo(function ComposerDock({ actions, onFindInPage, onSend, onOpenSettings }: ComposerDockProps) {
  const composerText = useWorkbench((state) => state.draft);
  const selectedSessionId = useWorkbench((state) => safeText(state.selectedSessionId));
  const status = useWorkbench((state) => state.session.snapshot?.state || (state.selectedSessionId ? state.sessions.get(state.selectedSessionId)?.state : undefined));
  const rowTarget = useWorkbench((state) => state.selectedSessionId ? state.sessions.get(state.selectedSessionId)?.target : undefined);
  const rowSessionId = useWorkbench((state) => state.selectedSessionId ? state.sessions.get(state.selectedSessionId)?.sessionId : undefined);
  const snapshotSessionId = useWorkbench((state) => state.session.snapshot?.sessionId);
  const streamId = useWorkbench((state) => state.session.streamId);
  const submitting = useWorkbench((state) => state.session.pending.has("sending"));
  const connected = useWorkbench((state) => state.session.connection === "connected");
  const catalog = useWorkbench((state) => state.session.nativeCatalog?.value);
  const referenceCandidates = useWorkbench((state) => state.session.referenceCandidates);
  const autocomplete = useWorkbench((state) => state.session.extensionUi?.autocomplete);
  const plainSendAvailable = useWorkbench((state) => state.session.banner?.plainSendAvailable === true);
  const queue = useWorkbench((state) => state.queue);
  const attachments = useWorkbench((state) => state.attachments);
  const attachedReferences = useWorkbench((state) => state.references);
  const messages = useWorkbench((state) => state.session.snapshot?.messages);
  const uiLoading = useWorkbench(extensionUiInitializing);
  const resumable = useWorkbench(isResumableSession);
  const { busy, cancelling } = useBusy();
  // Only manual /compact or idle branch summarization blocks sends; running auto-compaction queues natively.
  const compacting = useWorkbench((state) => state.session.snapshot?.operation?.kind === "compact" || (state.session.snapshot?.compacting === true && !state.session.snapshot?.operation));
  const autoCompacting = useWorkbench((state) => state.session.snapshot?.compacting === true && Boolean(state.session.snapshot?.operation) && state.session.snapshot?.operation?.kind !== "compact");
  const sleeping = status === "sleeping";
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [popupDismissed, setPopupDismissed] = useState(false);
  const [referenceIndex, setReferenceIndex] = useState(0);
  const referenceListRef = useRef<HTMLDivElement>(null);
  const [plainMode, setPlainMode] = useState(false);
  const waitingForSession = useWorkbench(messageRoute) === "waiting" && (plainMode || !settingsCommandSection(composerText));
  const [composition, setComposition] = useState(false);
  const composingRef = useRef(false);
  const compositionEndAtRef = useRef(0);
  const { helpCommand, setHelpCommand, shortcutsOpen, setShortcutsOpen } = useComposerDialogs();
  const [historyCursor, setHistoryCursor] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  useBackToClose(expanded, () => setExpanded(false), true);
  const sendFolds = useCallback(() => { setExpanded(false); onSend(); }, [onSend]);
  const { attach } = useComposerAttachments({ actions, sessionId: selectedSessionId, target: rowTarget });
  const [extensionCompletion, setExtensionCompletion] = useState<ExtensionCompletion | null>(null);
  const [extensionCursor, setExtensionCursor] = useState(composerText.length);
  const nextCursor = useRef<number | undefined>(undefined);
  const [trigger, setTrigger] = useState("");
  const completeReference = useRef<ComposerModel["completeReference"]["current"]>(null);
  const [extensionIndex, setExtensionIndex] = useState(0);
  const extensionListRef = useRef<HTMLDivElement>(null);
  useEffect(() => { return resetExtensionIndexBody({ setExtensionIndex }); }, [extensionCompletion]);
  useEffect(() => { return revealExtensionSelectionBody({ extensionListRef }); }, [extensionIndex]);
  const completionRequest = useRef(0);
  const setComposerText = actions.setDraft;
  const { normalizedComposerText, candidateOptions, activeCommand, commandElsewhere, commandMenuOpen } = useCommandMenu({ composerText, commands: catalog?.commands, popupDismissed });
  const { referenceQuery, sessionQuery, references: fileReferences, referenceMenuOpen, referenceBase } = referenceState({ composerText: trigger, candidates: referenceCandidates.value, popupDismissed });
  const sessionRows = useWorkbench((state) => sessionQuery !== null ? state.sessions : undefined);
  const references = useMemo(() => sessionRows && sessionQuery !== null
    ? searchSessionReferences(sessionRows, selectedSessionId, sessionQuery)
    : referenceQuery !== null && !referenceCandidates.loading && !referenceCandidates.error ? fileReferences : [],
  [sessionRows, sessionQuery, selectedSessionId, referenceQuery, fileReferences, referenceCandidates.loading, referenceCandidates.error]);
  useLayoutEffect(() => { setReferenceIndex(0); }, [referenceQuery, sessionQuery, selectedSessionId]);
  useEffect(() => { return resetReferenceIndexBody({ setReferenceIndex, references }); }, [references]);
  useEffect(() => { return revealReferenceSelectionBody({ referenceListRef }); }, [referenceIndex, references]);
  const { unknownControl, plainSuggested, queueMode, otherQueue, hasDraft } = composerMode({ normalizedComposerText, candidateOptions, activeCommand, composerText, plainSendAvailable, queue, attachments, attachedReferences });
  useEffect(() => { return loadExtensionCompletionBody({ completionRequest, setExtensionCompletion, autocomplete, composerText, extensionCursor, actions }); }, [actions, composerText, extensionCursor, selectedSessionId, streamId, autocomplete]);
  // Hide the previous directory before the next Enter can choose one of its rows.
  useLayoutEffect(() => { return loadReferenceCandidatesBody({ referenceQuery, actions }); }, [actions, referenceQuery, selectedSessionId, streamId, snapshotSessionId, rowTarget]);
  const applyExtensionCompletion = useCallback((item: ExtensionCompletionItem) => {
    const token = completionRequest.current;
    return applyExtensionCompletionBody({ composerText, extensionCursor, actions, extensionCompletion: { prefix: extensionCompletion?.prefix ?? "" },
      apply: (text, position) => {
        if (token !== completionRequest.current) return;
        nextCursor.current = position;
        setComposerText(text);
        setExtensionCompletion(null);
        setPopupDismissed(true);
      } }, item);
  }, [actions, composerText, extensionCompletion?.prefix, extensionCursor, setComposerText]);
  const selectCandidate = useCallback((candidate: ComposerCommand | undefined) => {
    if (candidate && composingRef.current) {
      // Replacing the composing node first can leave Chromium without a compositionend event.
      const input = document.getElementById("composer");
      input?.blur();
      input?.focus({ preventScroll: true });
    }
    selectCandidateBody({ setComposerText, setCandidateIndex, setPopupDismissed, onOpenSettings }, candidate);
  }, [setComposerText, onOpenSettings]);
  /** A directory keeps browsing; a file replaces the token with an object. */
  const selectReference = useCallback((reference: ReferenceCandidateView | undefined) => {
    const value = selectReferenceBody({ referenceBase, rowTarget, rowSessionId, snapshotSessionId, attachedReferences }, reference);
    if (value !== undefined) completeReference.current?.(value);
  }, [referenceBase, attachedReferences, snapshotSessionId, rowTarget, rowSessionId]);
  const sendDraft = useCallback((sendQueue: QueueMode = queueMode) => { return sendDraftBody({ composerText, composingRef, compositionEndAtRef, selectedSessionId, submitting, uiLoading, waitingForSession, compacting, onSend: sendFolds, actions, plainMode, attachments, attachedReferences, setPlainMode, setHistoryCursor, setComposerText, onOpenSettings }, sendQueue); }, [actions, compacting, composerText, plainMode, queueMode, selectedSessionId, submitting, uiLoading, waitingForSession, sendFolds, attachments, attachedReferences, setComposerText, onOpenSettings]);
  const submitDraft = useCallback((event: FormEvent) => { return submitDraftBody({ sendDraft }, event); }, [sendDraft]);
  const { promptHistory } = usePromptHistory({ messages });
  const setComposerValue = useCallback((value: unknown) => { return setComposerValueBody({ setComposerText, setPopupDismissed }, value); }, [setComposerText]);
  /** Shell-style prompt recall: ArrowUp from an empty composer walks back through sent prompts. */
  const recallPrompt = useCallback((delta: number) => {
    if (historyCursor === null && (attachedReferences.length || attachments.length)) return false;
    return recallPromptBody({ promptHistory, historyCursor, setHistoryCursor, setComposerValue: (text) => {
      const { draft, attachments, references } = unpackDraft(text);
      setComposerText(draft, { attachments, references });
      setPopupDismissed(false);
    } }, delta);
  }, [historyCursor, promptHistory, setComposerText, attachments, attachedReferences]);
  const handleInputKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => { return handleInputKeyDownBody({ composingRef, compositionEndAtRef, composition, referenceMenuOpen, setPopupDismissed, references, referenceIndex, setReferenceIndex, selectReference, popupDismissed, extensionCompletion, applyExtensionCompletion, extensionIndex, commandMenuOpen, setExtensionIndex, setCandidateIndex, candidateOptions, candidateIndex, selectCandidate, composerText, extensionCursor, historyCursor, recallPrompt, sendDraft, busy, otherQueue, queueMode, expanded }, event); }, [expanded, applyExtensionCompletion, extensionCompletion, extensionIndex, busy, candidateIndex, candidateOptions, commandMenuOpen, composerText, extensionCursor, composition, historyCursor, otherQueue, popupDismissed, queueMode, recallPrompt, referenceIndex, referenceMenuOpen, references, selectCandidate, selectReference, sendDraft]);
  const inputChanged: ComposerModel["inputChanged"] = ({ draft, attachments, references }) => {
    if (sleeping) void actions.wakeSession();
    setComposerText(draft, { attachments, references });
    setCandidateIndex(0);
    setHistoryCursor(null);
    setPopupDismissed(false);
  };
  useBackToClose(referenceMenuOpen || commandMenuOpen || (!popupDismissed && Boolean(extensionCompletion?.items?.length)), () => setPopupDismissed(true), true);
  const model: ComposerModel = { busy, cancelling, compacting, autoCompacting, referenceMenuOpen, sessionSearch: sessionQuery !== null, referenceListRef, references, referenceCandidates, referenceIndex, setReferenceIndex, selectReference, submitDraft, popupDismissed, extensionCompletion, extensionListRef, extensionIndex, setExtensionIndex, applyExtensionCompletion, commandMenuOpen, candidateOptions, candidateIndex, selectCandidate, setCandidateIndex, setHelpCommand, plainSuggested, commandElsewhere, unknownControl, normalizedComposerText, plainMode, setPlainMode, nextCursor, completeReference, setTrigger, attach, attachments, attachedReferences, status, connected, queueMode, composerText, inputChanged, setExtensionCursor, composingRef, compositionEndAtRef, setComposition, uploadFiles: attach.add, resumable, sleeping, selectedSessionId, uiLoading, waitingForSession, handleInputKeyDown, setComposerValue, findCurrentPage: onFindInPage, setShortcutsOpen, hasDraft, submitting, otherQueue, expanded, setExpanded };
  return <>
    <Composer actions={actions} model={model} />
    <ShortcutsModal opened={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    <CommandHelpModal command={helpCommand} onClose={() => setHelpCommand(null)} onUse={(command) => { setHelpCommand(null); selectCandidate(command); window.setTimeout(() => document.getElementById("composer")?.focus(), 0); }} />
  </>;
});
