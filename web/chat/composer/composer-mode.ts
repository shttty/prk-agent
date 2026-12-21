import { likelyPlainText } from "./likely-plain-text.ts";
import { hasComposerDraft } from "./has-composer-draft.ts";
import type { ComposerCommand, QueueMode, StoredReference } from "./composer-types.ts";

type ComposerModeInput = { normalizedComposerText: string; candidateOptions: readonly ComposerCommand[]; activeCommand: ComposerCommand | null; composerText: string; plainSendAvailable: boolean; queue: string; attachedReferences: readonly StoredReference[]; attachments: readonly { path?: string }[] };

export function composerMode({ normalizedComposerText, candidateOptions, activeCommand, composerText, plainSendAvailable, queue, attachments, attachedReferences }: ComposerModeInput) {
  const unknownControl = normalizedComposerText.startsWith("/") && !activeCommand && candidateOptions.length === 0 && /^\/\S+/.test(normalizedComposerText);
  const plainSuggested = likelyPlainText(composerText) || unknownControl || plainSendAvailable;
  const queueMode: QueueMode = queue === "followUp" ? "followUp" : "steer";
  const otherQueue: QueueMode = queueMode === "steer" ? "followUp" : "steer";
  const hasDraft = hasComposerDraft(composerText, attachments, attachedReferences);
  return { unknownControl, plainSuggested, queueMode, otherQueue, hasDraft };
}
