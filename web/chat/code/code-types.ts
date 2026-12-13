import type { BundledLanguage } from "shiki/langs";
import type { ShikiLine, ShikiScheme, ShikiSnapshot } from "./shiki/shiki-types.ts";
export type HighlightQuery = { name?: string; filename?: string };
/** One highlighted run: the text and its token class ("" for plain text). */
export type Segment = [text: string, className: string];
export type HighlightedLines = Segment[][];
export type HighlightedLine = Segment[] | ShikiLine;

export type HighlightCommand = { log: string } | { revision: number; language: BundledLanguage; scheme: ShikiScheme; from: number; to: number; text: string };
export type HighlightRequest = { id: number } & (HighlightCommand | { close: true });
export type HighlightReply = { id: number } & (
  | { log: HighlightedLines }
  | (ShikiSnapshot & { fromLine: number; toLine: number })
  | { error: string }
);
