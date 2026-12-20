import type { WorkbenchState } from "../../workbench/store/store-types.ts";
import { draftObjects } from "../../workbench/store/drafts/draft-objects.ts";
import { quoteSource, type QuoteReference } from "../references/quote-source.ts";
import { quoteNumbers } from "./quote-numbers.ts";

/** Ordinary input lives on its request from submit until acceptance or explicit retrieval. */
export function unsettledQuotes(localMessages: WorkbenchState["session"]["localMessages"]) {
  const quotes = [];
  for (const [requestId, { status, optimistic, text }] of localMessages) {
    if (!optimistic || status === "accepted") continue;
    const objects = draftObjects(optimistic);
    for (const quote of quoteNumbers<QuoteReference>(optimistic.references, quotes.length)) {
      const { reference } = quote;
      const note = reference[quoteSource]?.note;
      const index = objects.indexOf(reference);
      const start = reference.offset === undefined ? undefined : reference.offset - index;
      const next = objects[index + 1]?.offset;
      const confirmed = note && start !== undefined && text.startsWith(note, start) && (next === undefined || start + note.length <= next - index - 1);
      quotes.push({ ...quote, requestId, status, note: confirmed ? note : undefined });
    }
  }
  return quotes;
}
