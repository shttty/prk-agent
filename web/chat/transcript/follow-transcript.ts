import type { PendingDisclosure, ScrollRef, SetState, ViewportRef } from "./scroll-types.ts";
import { isAtTranscriptEnd } from "./is-at-transcript-end.ts";

type FollowTranscript = {
  pin: () => void; viewportRef: ViewportRef; messagesRef: ScrollRef<HTMLElement | null>; composerOverlays: HTMLElement | null; scrollReady: boolean;
  followRef: ScrollRef<boolean>; searchOpen: boolean; disclosureRef: ScrollRef<PendingDisclosure | null>; lastScrollTopRef: ScrollRef<number>;
  setAwayFromBottom: SetState<boolean>; setNewMessages: SetState<boolean>;
};

/** Keeps the transcript pinned while following, and updates awayFromBottom across all viewport, message and composer feedback resizes. */
export function followTranscript({ pin, viewportRef, messagesRef, composerOverlays, scrollReady, followRef, searchOpen, disclosureRef, lastScrollTopRef, setAwayFromBottom, setNewMessages }: FollowTranscript) {
  if (!scrollReady || typeof ResizeObserver !== "function") return undefined;
  const viewport = viewportRef.current;
  const messages = messagesRef.current;
  if (!viewport) return undefined;
  const chatContainer = viewport.closest<HTMLElement>(".chat-container");
  const sync = (entries: ResizeObserverEntry[] = []) => {
    if (!viewport.isConnected) return;
    // Sync the transcript tail before pinning. The strip floats above the composer, so neither the transcript
    // padding nor the monitor sheet's clearance can follow it through normal flow.
    if (composerOverlays && (!entries.length || entries.some(({ target }) => target !== messages))) {
      const { height, top } = composerOverlays.getBoundingClientRect();
      const clearance = chatContainer && chatContainer.getBoundingClientRect().bottom - top;
      (chatContainer ?? viewport).style.setProperty("--pi-composer-overlay-height", `${height}px`);
      if (clearance !== null) chatContainer?.style.setProperty("--pi-composer-clearance", `${clearance}px`);
    }
    if (disclosureRef.current) return;
    if (followRef.current && !searchOpen) {
      pin();
      lastScrollTopRef.current = viewport.scrollTop;
      setAwayFromBottom(false);
      setNewMessages(false);
      return;
    }
    const away = !isAtTranscriptEnd(viewport);
    setAwayFromBottom(away);
    if (!away) setNewMessages(false);
  };
  sync();
  const observer = new ResizeObserver(sync);
  observer.observe(viewport);
  if (chatContainer) observer.observe(chatContainer);
  if (messages) observer.observe(messages);
  if (composerOverlays) observer.observe(composerOverlays, { box: "border-box" });
  return () => observer.disconnect();
}
