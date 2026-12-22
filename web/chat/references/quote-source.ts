import type { StoredReference } from "../composer/composer-types.ts";

// Enumerable for object spreads (Lexical offsets and draft recovery), invisible to JSON storage and send.
export const quoteSource = Symbol("quoteSource");
export type QuoteSource = {
  messageId: string;
  range?: { part: number; start: number; end: number; content: string };
};
export type QuoteReference = StoredReference & { [quoteSource]?: QuoteSource };
