import { safeText } from "../../workbench/payloads/safe-text.js";
import type { StoredReference, ReferenceCandidateView } from "./composer-types.ts";
import { referenceAvailable } from "./references/reference-available.ts";

type SelectReference = {
  referenceBase: string; rowTarget?: string; rowSessionId?: string; snapshotSessionId?: string;
  attachedReferences: StoredReference[];
};

/** A directory keeps browsing, a duplicate consumes the token, a file or session becomes an object. */
export function selectReference({ referenceBase, rowTarget, rowSessionId, snapshotSessionId, attachedReferences }: SelectReference,
  reference?: ReferenceCandidateView): StoredReference | string | undefined {
  if (!reference || !referenceAvailable(reference)) return;
  if (reference.type === "session" && reference.sessionId) {
    const { sessionId, name } = reference;
    if (attachedReferences.some((entry) => entry.type === "session" && entry.sessionId === sessionId)) return "";
    return { type: "session", source: "user", sessionId, ...(name ? { name } : {}) };
  }
  const path = safeText(reference.path);
  const name = safeText(reference.name) || path.split("/").pop();
  if (!name) return;
  const shown = `${referenceBase}${name}`;
  if (reference.navigable) return `@${shown}/`;
  const target = safeText(reference.target) || safeText(rowTarget);
  const sessionId = safeText(reference.sessionId) || safeText(snapshotSessionId) || safeText(rowSessionId);
  if (!path || !target || !sessionId) return;
  if (attachedReferences.some((entry) => entry.path === path && entry.target === target && entry.sessionId === sessionId)) return "";
  return { type: "target-file", source: "session-target", target, sessionId, path, name: shown };
}
