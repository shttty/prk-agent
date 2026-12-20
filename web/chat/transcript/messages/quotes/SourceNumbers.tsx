import { useLayoutEffect, useRef } from "react";
import { UnstyledButton } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useWorkbench } from "../../../../workbench/subscription/use-workbench.ts";
import { quoteNumbers } from "../../../composer/quote-numbers.ts";
import { unsettledQuotes } from "../../../composer/unsettled-quotes.ts";
import type { TranscriptMessage } from "../../../conversation/conversation-types.ts";
import { quoteSource, type QuoteReference } from "../../../references/quote-source.ts";
import { sourceRange } from "./source-range.ts";
import "./quotes.css";

/** Draft and unaccepted requests use the same numbering as the composer rail. */
export function SourceNumbers({ message }: { message: TranscriptMessage }) {
  const references = useWorkbench(state => state.references);
  const local = useWorkbench(state => state.session.localMessages);
  const pending = unsettledQuotes(local);
  const custom = message.metadata.custom;
  const items: { number: number; reference: QuoteReference }[] = [...pending, ...quoteNumbers(references, pending.length)];
  return items.map(({ number, reference }) => {
    const { sessionId, entryId } = reference;
    const source = reference[quoteSource];
    if (sessionId !== custom.entrySessionId || !entryId) return null;
    if (entryId !== custom.entryId && !message.content.some(part => part.type === "text" && part.entryId === entryId)) return null;
    if (custom.peerMessage && (source ? source.messageId !== message.id : custom.peerMessage.batch)) return null;
    return <SourceBadge key={number} number={number} reference={reference} content={message.content} />;
  });
}

function SourceBadge({ number, reference, content }: { number: number; reference: QuoteReference; content: TranscriptMessage["content"] }) {
  const { t } = useTranslation();
  const button = useRef<HTMLButtonElement>(null);
  const source = reference[quoteSource];
  useLayoutEffect(() => {
    const node = button.current;
    const row = node?.closest<HTMLElement>("[data-message-id]");
    const body = node?.parentElement;
    if (!node || !row || !body || !source?.range) return;
    const range = sourceRange(row, source);
    if (!range) return;
    const marks = CSS.highlights?.get("pi-quoted") ?? (CSS.highlights && new Highlight());
    if (marks) {
      marks.add(range);
      CSS.highlights.set("pi-quoted", marks);
    }
    // Badge exception: the rendered line end follows wrapping, font changes and disclosure height.
    const place = () => {
      const rects = range.getClientRects();
      const end = rects[rects.length - 1];
      const box = body.getBoundingClientRect();
      if (!end || !box.height || end.top >= box.bottom || end.bottom <= box.top) { delete node.dataset.pinned; return; }
      node.dataset.pinned = "true";
      const left = Math.max(0, Math.min(end.right - box.left, box.width - node.offsetWidth - 4));
      let top = end.top - box.top - node.offsetHeight / 2;
      for (const other of body.querySelectorAll<HTMLElement>(".pi-source-number[data-pinned]")) {
        if (other === node) break;
        if (Math.abs(other.offsetLeft - left) < node.offsetWidth && Math.abs(other.offsetTop - top) < node.offsetHeight) top = other.offsetTop + node.offsetHeight;
      }
      node.style.left = `${left}px`;
      node.style.top = `${top}px`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(body);
    return () => {
      observer.disconnect();
      delete node.dataset.pinned;
      marks?.delete(range);
      if (marks?.size === 0) CSS.highlights.delete("pi-quoted");
    };
  }, [source, content]);
  return <UnstyledButton ref={button} className="pi-source-number" data-quote-number={number} data-action="source-number"
    title={reference.text} aria-label={t("transcript.selection.number", { number })} onClick={() => {
      document.querySelector<HTMLButtonElement>(`[data-action="edit-reference"][data-quote-number="${number}"]`)?.click();
    }} />;
}
