import { safeText } from "../../workbench/payloads/safe-text.js";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import type { StoredReference, ReferenceCandidateView, Setter } from "./composer-types.ts";
import { replaceReferenceToken } from "./references/replace-reference-token.ts";
import { referenceAvailable } from "./references/reference-available.ts";
import { attachSessionReference } from "./references/attach-session-reference.ts";

type SelectReference = {
  referenceBase: string; setComposerText: (text: string) => void; composerText: string; setPopupDismissed: Setter<boolean>; rowTarget: string | undefined;
  rowSessionId: string | undefined; snapshotSessionId: string | undefined; attachedReferences: StoredReference[]; actions: ChatActions;
};

export function selectReference({ referenceBase, setComposerText, composerText, setPopupDismissed, rowTarget, rowSessionId, snapshotSessionId, attachedReferences, actions }: SelectReference, reference: ReferenceCandidateView | undefined) {
    if (reference?.type === "session" && reference.sessionId) {
      attachSessionReference(actions, attachedReferences, reference.sessionId, reference.name);
      setComposerText(replaceReferenceToken(composerText, ""));
      setPopupDismissed(true);
      return;
    }
    const path = safeText(reference?.path);
    const name = safeText(reference?.name) || path.split("/").pop();
    if (!reference || !name || !referenceAvailable(reference)) return;
    // Inserted as the user writes it (relative or /abs); the reference itself keeps the candidate's absolute target path.
    const shown = `${referenceBase}${name}`;
    if (reference.navigable === true) {
      setComposerText(replaceReferenceToken(composerText, `@${shown}/`));
      setPopupDismissed(false);
      return;
    }
    const target = safeText(reference.target) || safeText(rowTarget);
    const sessionId = safeText(reference.sessionId) || safeText(snapshotSessionId) || safeText(rowSessionId);
    if (!path || !target || !sessionId) return;
    const value: StoredReference = { type: "target-file", source: "session-target", target, sessionId, path, name: shown };
    const existing = attachedReferences.findIndex((entry) => entry.path === path && entry.target === target && entry.sessionId === sessionId);
    actions.setReferences(existing >= 0 ? attachedReferences : [...attachedReferences, value]);
    setComposerText(replaceReferenceToken(composerText, `@${shown} `));
    setPopupDismissed(false);
  }
