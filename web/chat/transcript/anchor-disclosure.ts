import type { PendingDisclosure, ScrollRef, SetState, TranscriptListHandle, ViewportRef } from "./scroll-types.ts";
import { isAtTranscriptEnd } from "./is-at-transcript-end.ts";

type AnchorDisclosure = { listRef: ScrollRef<TranscriptListHandle | null>; disclosureRef: ScrollRef<PendingDisclosure | null>; viewportRef: ViewportRef; lastScrollTopRef: ScrollRef<number>; setAwayFromBottom: SetState<boolean> };

export function anchorDisclosure({ listRef, disclosureRef, viewportRef, lastScrollTopRef, setAwayFromBottom }: AnchorDisclosure) {
    const pending = disclosureRef.current;
    const viewport = viewportRef.current;
    if (!pending || !viewport) return;
    disclosureRef.current = null;
    const delta = pending.node.getBoundingClientRect().top - pending.top;
    listRef.current?.scrollTo(pending.scrollTop + delta, delta > 0 ? pending.node : undefined);
    lastScrollTopRef.current = viewport.scrollTop;
    setAwayFromBottom(!isAtTranscriptEnd(viewport));
  }
