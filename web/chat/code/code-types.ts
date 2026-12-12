export type HighlightQuery = { name?: string; filename?: string };
/** One highlighted run: the text and its token class ("" for plain text). */
export type Segment = [text: string, className: string];
export type HighlightedLines = Segment[][];
