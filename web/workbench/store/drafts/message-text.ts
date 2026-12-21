import { quoteNumbers } from "../../../chat/composer/quote-numbers.ts";
import type { StoredReference } from "../../session-storage/session-storage-types.ts";

/** Append draft comments in quote order without moving inline objects in the typed text. */
export function messageText(text: string, references: readonly StoredReference[]): string {
  const quotes = quoteNumbers(references.toSorted((a, b) => (a.offset ?? Infinity) - (b.offset ?? Infinity)));
  const notes = quotes.flatMap(({ reference: { note }, number }) => {
    if (!note?.trim()) return [];
    return [quotes.length > 1 ? `[Quote ${number}] ${note}` : note];
  });
  return [text, ...notes].filter(Boolean).join("\n\n");
}
