import type { ScrollRef, SetState, ViewportRef } from "./scroll-types.ts";
import { isAtTranscriptEnd } from "./is-at-transcript-end.ts";

type NotifyChange = {
  sessionId: string | undefined; entryId: string | undefined; historyEntryIds: readonly (string | null)[] | undefined;
  previousEndRef: ScrollRef<{ sessionId: string; entryId: string } | null>;
  scrollReady: boolean; following: boolean; viewportRef: ViewportRef; setNewMessages: SetState<boolean>;
};

export function notifyTranscriptChange({ sessionId, entryId, historyEntryIds, previousEndRef, scrollReady, following, viewportRef, setNewMessages }: NotifyChange) {
  const previous = previousEndRef.current;
  previousEndRef.current = sessionId && entryId ? { sessionId, entryId } : null;
  if (!scrollReady || !previous || previous.sessionId !== sessionId || !historyEntryIds?.includes(previous.entryId)) {
    setNewMessages(false);
    return;
  }
  // Paging backwards or replaying the same messages after a wake keeps their visible tail unchanged.
  if (!following && entryId && entryId !== previous.entryId) {
    const viewport = viewportRef.current;
    if (viewport && !isAtTranscriptEnd(viewport)) setNewMessages(true);
  }
}
