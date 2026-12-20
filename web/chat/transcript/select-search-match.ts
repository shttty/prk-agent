import { t } from "../../i18n/assemble-i18n.ts";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import type { ScrollRef, SetState, RevealOptions } from "./scroll-types.ts";
import { matchTranscriptMessages } from "./match-transcript-messages.ts";

type SelectSearchMatch = {
  searchRequest: ScrollRef<number>; setSearchError: SetState<string>; setSearchMatches: SetState<string[]>; setSearchIndex: SetState<number>; setSearchStatus: SetState<string>;
  actions: ChatActions; revealMessage: (id: string, options?: RevealOptions) => void;
};

export async function selectSearchMatch({ searchRequest, setSearchError, setSearchMatches, setSearchIndex, setSearchStatus, actions, revealMessage }: SelectSearchMatch, query: string, offset: number) {
  const request = ++searchRequest.current;
  setSearchError("");
  if (!query.trim()) { setSearchMatches([]); setSearchIndex(0); setSearchStatus(""); return; }
  setSearchStatus("loading");
  try {
    const messages = await actions.loadTranscriptContent();
    // Let the runtime receive the projection with the newly loaded tool content before navigating to it.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    if (request !== searchRequest.current) return;
    const matches = matchTranscriptMessages(messages, query);
    const nextIndex = matches.length ? ((offset % matches.length) + matches.length) % matches.length : 0;
    setSearchMatches(matches);
    setSearchIndex(nextIndex);
    setSearchStatus("ready");
    const target = matches[nextIndex];
    if (target === undefined) return;
    const needle = query.trim().toLocaleLowerCase();
    let locateLine = false;
    revealMessage(target, { openDetails: true, prepare: row => {
      locateLine = Boolean(row.querySelector("details:not([open])")) || row.clientHeight > (row.closest("#transcript")?.clientHeight ?? 0) / 2;
      for (const fold of row.querySelectorAll(".pi-message-fold")) {
        if (fold.scrollHeight <= fold.clientHeight + 1 || !fold.textContent?.toLocaleLowerCase().includes(needle)) continue;
        fold.dispatchEvent(new Event("prk:reveal-quote"));
        locateLine = true;
      }
      return row;
    }, onReveal: () => {
      if (!locateLine) return;
      // Let the newly mounted details and capped Markdown commit before locating a line within a long row.
      requestAnimationFrame(() => {
        if (request !== searchRequest.current) return;
        revealMessage(target, { prepare: row => matchingLine(row, needle) });
      });
    } });
  } catch (error) {
    if (request !== searchRequest.current) return;
    setSearchStatus("error");
    setSearchError(error instanceof Error ? error.message : t("transcript.search.failed"));
    setSearchMatches([]);
  }
}

function matchingLine(row: HTMLElement, needle: string) {
  const viewport = row.closest("#transcript");
  if (!viewport || row.clientHeight < viewport.clientHeight / 2) return row;
  const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = node.nodeValue ?? "";
    const index = value.toLocaleLowerCase().indexOf(needle);
    if (index < 0 || index + needle.length > value.length) continue;
    const range = document.createRange();
    range.setStart(node, index);
    range.setEnd(node, index + needle.length);
    if (range.getBoundingClientRect().height) return range;
  }
  return row;
}
