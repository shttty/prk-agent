import type { Presentation, ScrollRef, SetState, TranscriptListHandle, ViewportRef } from "./scroll-types.ts";
import { isAtTranscriptEnd } from "./is-at-transcript-end.ts";

type RestoreScroll = {
  viewportRef: ViewportRef; listRef: ScrollRef<TranscriptListHandle | null>; sessionId: string | undefined;
  savedPresentation: Presentation | null; scrollReady: boolean; renderedMessageCount: number; messageCount: number;
  restoringScrollRef: ScrollRef<boolean>; lastScrollTopRef: ScrollRef<number>;
  setFollowOutput: (follow: boolean) => void; setRestoredSession: SetState<string | undefined>; setAwayFromBottom: SetState<boolean>;
};

export function restoreScroll({ viewportRef, listRef, sessionId, savedPresentation, scrollReady, renderedMessageCount, messageCount, restoringScrollRef, lastScrollTopRef, setFollowOutput, setRestoredSession, setAwayFromBottom }: RestoreScroll) {
  if (!sessionId) { setRestoredSession(undefined); return; }
  const viewport = viewportRef.current;
  const list = listRef.current;
  if (!viewport || !list || scrollReady || renderedMessageCount !== messageCount) return;
  restoringScrollRef.current = true;
  // Older saved positions do not say whether they were following the tail. An empty position has no reading anchor.
  const savedAtEnd = savedPresentation?.atEnd ?? !(savedPresentation?.anchor || savedPresentation?.scrollTop);
  const position = savedAtEnd ? null : savedPresentation;
  let frame = 0;
  const finish = () => {
    frame = requestAnimationFrame(() => {
      lastScrollTopRef.current = viewport.scrollTop;
      const atEnd = isAtTranscriptEnd(viewport);
      setFollowOutput(!position || atEnd);
      setAwayFromBottom(Boolean(position) && !atEnd);
      restoringScrollRef.current = false;
      setRestoredSession(sessionId);
    });
  };
  // Cached rows can mount with the new virtualizer before it attaches to the viewport in the commit.
  frame = requestAnimationFrame(() => {
    if (!position) { list.pin(); finish(); }
    else if (!list.revealMessage(position.anchor?.key, { offset: position.anchor?.offset, onReveal: finish })) {
      list.scrollTo(position.scrollTop);
      finish();
    }
  });
  return () => {
    cancelAnimationFrame(frame);
    list.cancelReveal();
    restoringScrollRef.current = false;
  };
}
