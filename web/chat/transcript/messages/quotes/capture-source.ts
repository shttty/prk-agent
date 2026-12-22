import type { QuoteSource } from "../../../references/quote-source.ts";

/** Save rendered offsets, never a live DOM Range that would retain a virtualized row. */
export function captureSource(selection: Range, part?: HTMLElement | null): QuoteSource | undefined {
  const row = part?.closest<HTMLElement>("[data-message-id]");
  const messageId = row?.dataset.messageId;
  if (!row || !messageId || !part || !part.contains(selection.endContainer)) return;
  const before = document.createRange();
  before.selectNodeContents(part);
  before.setEnd(selection.startContainer, selection.startOffset);
  const start = before.toString().length;
  return { messageId, range: {
    part: Array.from(row.querySelectorAll("[data-quote-role]")).indexOf(part),
    start, end: start + selection.toString().length, content: part.textContent,
  } };
}
