import type { ComposerCommand, Setter } from "./composer-types.ts";
import { settingsCommandSection } from "./commands/settings-command-section.ts";

type SelectCommand = { setComposerText: (text: string) => void; setCandidateIndex: Setter<number>; setPopupDismissed: Setter<boolean>; onOpenSettings: (section: string) => void };

/** Fills the picked command in for its arguments; the Web's own settings shortcuts take none and open at once. */
export function selectCandidate({ setComposerText, setCandidateIndex, setPopupDismissed, onOpenSettings }: SelectCommand, candidate: ComposerCommand | undefined) {
  if (!candidate) return;
  const section = candidate.source === "web" ? settingsCommandSection(`/${candidate.name}`) : null;
  setComposerText(section ? "" : `${candidate.prefix || "/"}${candidate.name} `);
  setCandidateIndex(0);
  setPopupDismissed(false);
  if (section) onOpenSettings(section);
}
