import type { PythonLine, PythonScheme, PythonSnapshot } from "./shiki/python-types.ts";
export type HighlightQuery = { name?: string; filename?: string };
/** One highlighted run: the text and its token class ("" for plain text). */
export type Segment = [text: string, className: string];
export type HighlightedLines = Segment[][];
export type HighlightedLine = Segment[] | PythonLine;

export type HighlightCommand = { log: string } | { revision: number; scheme: PythonScheme; from: number; to: number; text: string };
export type HighlightRequest = { id: number } & (HighlightCommand | { close: true });
export type HighlightReply = { id: number } & (
  | { log: HighlightedLines }
  | (PythonSnapshot & { fromLine: number; toLine: number })
  | { error: string }
);
