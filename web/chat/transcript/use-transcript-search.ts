import { useCallback, useEffect, useRef, useState } from "react";
import { resetTranscriptSearch } from "./reset-transcript-search.ts";
import { selectSearchMatch } from "./select-search-match.ts";
import { findCurrentPage } from "./find-current-page.ts";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import type { RevealOptions, ViewportRef } from "./scroll-types.ts";
import { closeSearch } from "./close-search.ts";

type TranscriptSearch = {
  actions: ChatActions; revealMessage: (id: string, options?: RevealOptions) => void; setFollowing: (follow: boolean) => void; viewportRef: ViewportRef;
  streamId: string | null; sessionId: string | undefined; historyEnd: string | null | undefined; historyRevision: number;
};

export type TranscriptSearchModel = ReturnType<typeof useTranscriptSearch>;

export function useTranscriptSearch({ actions, revealMessage, setFollowing, viewportRef, streamId, sessionId, historyEnd, historyRevision }: TranscriptSearch) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [searchMatches, setSearchMatches] = useState<string[]>([]);
  const [searchIndex, setSearchIndex] = useState(0);
  const [searchStatus, setSearchStatus] = useState("");
  const [searchError, setSearchError] = useState("");
  const searchRequest = useRef(0);
  useEffect(() => { resetTranscriptSearch({ searchRequest, setSearchMatches, setSearchStatus, setSearchError }); }, [streamId, sessionId, historyEnd, historyRevision]);
  const select = useCallback((query: string, offset = 0) => selectSearchMatch({ searchRequest, setSearchError, setSearchMatches, setSearchIndex, setSearchStatus, actions, revealMessage }, query, offset), [actions, revealMessage]);
  const open = useCallback(() => findCurrentPage({ setSearchOpen, setFollowOutput: setFollowing }), [setFollowing]);
  const close = useCallback(() => closeSearch({ searchRequest, setSearchOpen, setSearchText, setSearchMatches, setSearchIndex }), []);
  useEffect(() => {
    const viewport = viewportRef.current;
    const reveal = (event: Event) => {
      // Native details use toggle, not necessarily beforematch. A React-driven toggle already agrees with the marker.
      const target = event.target;
      if (!(target instanceof Element) || (event.type !== "beforematch" && !target.matches('details[open][data-process-open="false"]'))) return;
      setFollowing(false);
    };
    viewport?.addEventListener("beforematch", reveal, true);
    viewport?.addEventListener("toggle", reveal, true);
    const find = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey || (!event.ctrlKey && !event.metaKey) || event.key.toLowerCase() !== "f") return;
      const target = event.target;
      if (!viewportRef.current || !sessionId || !(target instanceof Element)) return;
      if (target.closest(".cm-editor, .xterm, #transcript-search")) return;
      event.preventDefault();
      open();
    };
    const findFromHeader = () => { if (sessionId && viewportRef.current) open(); };
    document.addEventListener("prk:find-current-page", findFromHeader);
    document.addEventListener("keydown", find);
    return () => {
      viewport?.removeEventListener("beforematch", reveal, true);
      viewport?.removeEventListener("toggle", reveal, true);
      document.removeEventListener("prk:find-current-page", findFromHeader);
      document.removeEventListener("keydown", find);
    };
  }, [open, sessionId, setFollowing, viewportRef]);
  return { searchOpen, searchStatus, searchMatches, closeSearch: close, searchText, setSearchText, selectSearchMatch: select, searchIndex, searchError, open };
}
