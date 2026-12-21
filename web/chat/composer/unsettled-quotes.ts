import type { WorkbenchState } from "../../workbench/store/store-types.ts";
import { quoteNumbers } from "./quote-numbers.ts";

/** Ordinary input lives on its request from submit until acceptance or explicit retrieval. */
export function unsettledQuotes(localMessages: WorkbenchState["session"]["localMessages"]) {
  const quotes = [];
  for (const [requestId, { status, optimistic }] of localMessages) {
    if (!optimistic || status === "accepted") continue;
    const references = optimistic.references.toSorted((a, b) => (a.offset ?? Infinity) - (b.offset ?? Infinity));
    for (const quote of quoteNumbers(references, quotes.length)) {
      quotes.push({ ...quote, requestId, status });
    }
  }
  return quotes;
}
