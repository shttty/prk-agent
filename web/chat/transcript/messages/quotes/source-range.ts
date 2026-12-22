import type { QuoteSource } from "../../../references/quote-source.ts";

/** Verify the original part before mapping offsets. Repeated passages never require a text search. */
export function sourceRange(row: HTMLElement, source: QuoteSource) {
  const { range } = source;
  if (!range || source.messageId !== row.dataset.messageId) return;
  const root = row.querySelectorAll("[data-quote-role]")[range.part];
  if (!root || root.textContent !== range.content) return;
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const result = document.createRange();
  let offset = 0;
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    const end = offset + (node.nodeValue?.length ?? 0);
    if (offset <= range.start && range.start < end) result.setStart(node, range.start - offset);
    if (range.end <= end) {
      result.setEnd(node, range.end - offset);
      return result;
    }
    offset = end;
  }
}
