import type { ReferenceCandidateView } from "./composer-types.ts";
import { referenceToken } from "./references/reference-token.ts";
export function referenceState({ composerText, candidates, popupDismissed }: { composerText: string; candidates: ReferenceCandidateView[]; popupDismissed: boolean }) {
  const token = popupDismissed ? null : referenceToken(composerText);
  const sessionQuery = token?.session ? token.query : null;
  const referenceQuery = token && !token.session ? token.query : null;
  const referenceMenuOpen = token !== null;
  // What the user typed up to the last "/" (relative, /abs, or ~/): picked names are appended to it as written.
  const referenceBase = referenceQuery === null ? ""
    : referenceQuery === "~" ? "~/"
    : referenceQuery.slice(0, referenceQuery.lastIndexOf("/") + 1);
  return { referenceQuery, sessionQuery, references: candidates, referenceMenuOpen, referenceBase };
}
