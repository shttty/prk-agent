import type { RefObject } from "react";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import type { StoredAttachment, StoredReference, QueueMode, Setter } from "./composer-types.ts";
import { hasComposerDraft } from "./has-composer-draft.ts";
import { settingsCommandSection } from "./commands/settings-command-section.ts";
import { isImeGuarded } from "./ime-guard.ts";

type SendDraft = {
  composerText: string; composingRef: RefObject<boolean>; compositionEndAtRef?: RefObject<number>; selectedSessionId: string; submitting: boolean; uiLoading: boolean; waitingForSession: boolean; compacting: boolean; onSend: () => void; actions: ChatActions;
  plainMode: boolean; attachments: StoredAttachment[]; attachedReferences: StoredReference[]; setPlainMode: Setter<boolean>; setHistoryCursor: Setter<number | null>;
  setComposerText: (text: string) => void; onOpenSettings: (section: string) => void;
};

// `onSend` lets the transcript follow the new message (scroll to the end) before the request goes out.
// `/login` and `/logout` open their settings page instead: nothing reaches the session, whatever its state.
export function sendDraft({ composerText, composingRef, compositionEndAtRef, selectedSessionId, submitting, uiLoading, waitingForSession, compacting, onSend, actions, plainMode, attachments, attachedReferences, setPlainMode, setHistoryCursor, setComposerText, onOpenSettings }: SendDraft, queue: QueueMode) {
    const text = composerText;
    if (isImeGuarded({ composing: composingRef.current, compositionEndAt: compositionEndAtRef?.current ?? 0 })) return;
    const section = plainMode ? null : settingsCommandSection(text);
    if (section) {
      setComposerText("");
      setHistoryCursor(null);
      onOpenSettings(section);
      return;
    }
    if (compacting || !hasComposerDraft(text, attachments, attachedReferences) || !selectedSessionId || submitting || uiLoading || waitingForSession) return;
    onSend();
    void actions.sendMessage(text, { queue, mode: plainMode ? "plain" : "auto", attachments, references: attachedReferences });
    setPlainMode(false);
    setHistoryCursor(null);
  }
