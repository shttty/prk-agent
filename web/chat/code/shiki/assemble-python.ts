import { createHighlighterCoreSync, splitLines, type GrammarState, type HighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import { getGrammarStack, GrammarState as ShikiGrammarState } from "@shikijs/primitive";
import python from "@shikijs/langs/python";
import type { PythonLine, PythonScheme } from "./python-types.ts";
import { replaceRows } from "./replace-rows.ts";

type Row = { raw: string; after: GrammarState };
// TextMate invalidates previous rule stacks on a theme change. Keep each loaded scheme fixed.
const highlighters: Partial<Record<PythonScheme, HighlighterCore>> = {};

export async function assemblePython(scheme: PythonScheme) {
  const { default: theme } = scheme === "dark"
    ? await import("@shikijs/themes/one-dark-pro")
    : await import("@shikijs/themes/one-light");
  const foreground = theme.colors?.["editor.foreground"];
  const background = theme.colors?.["editor.background"];
  if (!theme.name || !foreground || !background) throw new Error(`Incomplete ${scheme} Python theme`);
  const palette = { foreground, background };
  const shiki = highlighters[scheme] ??= createHighlighterCoreSync({
    engine: createJavaScriptRegexEngine(),
    langs: [python],
    themes: [theme],
  });
  // A timed-out TextMate line can return partial tokens and an incomplete continuation state.
  const options = { lang: "python", theme: theme.name, tokenizeTimeLimit: 0 };
  const initial = ShikiGrammarState.initial(options.lang, options.theme);
  const rows: Row[] = [{ raw: "", after: initial }];
  let length = 0;
  return { ...palette, replace };

  function replace(from: number, to: number, text: string) {
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from > to || to > length) {
      throw new RangeError(`Invalid Python replacement [${from}, ${to}) for length ${length}`);
    }
    if (from === to && !text) return { fromLine: 0, toLine: 0, lines: [] };
    const end = locate(to);
    const start = from === to ? end : locate(from, end.index, to - end.column);
    let suffix = end.index;
    let changed = rawAt(start.index).slice(0, start.column) + text;
    // At a line boundary the entire old end row can belong to the untouched suffix.
    if (end.column || (changed && !changed.endsWith("\n"))) {
      changed += rawAt(suffix++).slice(end.column);
    }
    const parts = splitLines(changed, true);
    if (suffix < rows.length) parts.pop(); // The suffix owns the line after the final LF.

    const nextRows: Row[] = [];
    const lines: PythonLine[] = [];
    let grammarState = rows[start.index - 1]?.after ?? initial;
    for (const [raw] of parts) highlight(raw);
    while (suffix < rows.length) {
      const before = getGrammarStack(rows[suffix - 1]?.after ?? initial, options.theme);
      if (before && getGrammarStack(grammarState, options.theme)?.equals(before)) break;
      highlight(rawAt(suffix++));
    }
    replaceRows(rows, start.index, suffix, nextRows);
    length += text.length - (to - from);
    return { fromLine: start.index, toLine: suffix, lines };

    function highlight(raw: string) {
      // Keep the exact separator in the cache: an edit may split or complete a CRLF.
      const line = raw.replace(/\r?\n$/, "");
      const tokens = shiki.codeToTokensBase(line, { ...options, grammarState });
      const after = shiki.getLastGrammarState(tokens);
      if (!after || !tokens[0]) throw new Error("Missing Shiki Python line or grammar state");
      grammarState = after;
      nextRows.push({ raw, after });
      lines.push(tokens[0].map(({ offset, content, color }) => ({
        from: offset, to: offset + content.length, color: color ?? palette.foreground,
      })));
    }
  }

  function locate(position: number, index = rows.length - 1, offset = length - rawAt(index).length) {
    while (offset > position) offset -= rawAt(--index).length;
    return { index, column: position - offset };
  }

  function rawAt(index: number) {
    const row = rows[index];
    if (!row) throw new RangeError(`Missing Python row ${index}`);
    return row.raw;
  }
}
