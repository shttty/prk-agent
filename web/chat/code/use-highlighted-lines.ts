import { useEffect, useRef, useState } from "react";
import { useComputedColorScheme } from "@mantine/core";
import { isPython } from "./is-python.ts";
import { connectHighlighter } from "./connect-highlighter.ts";
import { openPython } from "./shiki/open-python.ts";
import type { PythonSnapshot } from "./shiki/python-types.ts";
import type { HighlightedLines, HighlightQuery } from "./code-types.ts";
export const cache = new Map<string, HighlightedLines>();

export const CACHE_LIMIT = 48;

/** The query object can be new on every render. Only its language/path and scheme identify a document. */
export function useHighlightedLines(code: string, query: HighlightQuery | null | undefined, active: boolean, mutable: boolean) {
  const { name, filename } = query ?? {};
  const source = active && query ? `${name ?? ""}\0${filename ?? ""}` : null;
  const python = isPython(query);
  const theme = usePythonLines(code, python ? source : null, mutable);
  const log = source && name === "log" ? code : "";
  const [output, setOutput] = useState<{ text: string; lines: HighlightedLines }>();
  useEffect(() => {
    if (!log) return;
    const channel = connectHighlighter(reply => {
      if ("log" in reply) setOutput({ text: log, lines: reply.log });
    });
    channel.send({ log });
    return channel.close;
  }, [log]);
  const key = !python && !log && source && code ? `${source}\0${code}` : null;
  const [, rerender] = useState(0);
  useEffect(() => {
    if (!key || cache.has(key)) return undefined;
    let live = true;
    import("./highlight-lines.ts")
      .then((module) => module.highlightLines(code, { name, filename }))
      .then((lines) => {
        if (!lines) return;
        if (cache.size >= CACHE_LIMIT) for (const oldest of cache.keys()) { cache.delete(oldest); break; }
        cache.set(key, lines);
        if (live) rerender((count) => count + 1);
      })
      .catch(() => {});
    return () => { live = false; };
  }, [code, key, name, filename]);
  if (log) return { lines: output?.text === log ? output.lines : undefined, style: undefined };
  return python ? theme : { lines: key ? cache.get(key) : undefined, style: undefined };
}

type Result = { source: string; scheme: string; code: string; snapshot: PythonSnapshot };

function usePythonLines(code: string, source: string | null, mutable: boolean) {
  const scheme = useComputedColorScheme("light", { getInitialValueInEffect: false });
  const [result, setResult] = useState<Result>();
  const current = result && result.source === source && result.scheme === scheme ? result : undefined;
  const submit = useRef<((text: string) => void) | null>(null);
  // Release static documents once painted. Streams keep the same worker document, even through a deletion.
  const needed = mutable || (code && current?.code !== code) ? source : null;
  useEffect(() => {
    if (!needed) return;
    let previous = "";
    const doc = openPython(scheme, snapshot => setResult({ source: needed, scheme, code: previous, snapshot }));
    submit.current = text => {
      if (previous === text) return;
      let from = 0, to = previous.length, end = text.length;
      if (text.startsWith(previous)) from = to;
      else while (from < to && from < end && previous[from] === text[from]) from++;
      while (to > from && end > from && previous[to - 1] === text[end - 1]) { to--; end--; }
      doc.replace(from, to, text.slice(from, end));
      previous = text;
    };
    return () => { submit.current = null; doc.close(); };
  }, [scheme, needed]);
  useEffect(() => { submit.current?.(code); }, [code, scheme, needed]);

  if (!current) return { lines: undefined, style: undefined };
  const { lines, foreground, background } = current.snapshot;
  const style = { color: foreground, backgroundColor: background };
  if (current.code === code) return { lines, style };
  // Markdown appends a synthetic LF to a non-empty fence. During streaming its preceding line is still mutable.
  if (code.startsWith(current.code)) return { lines: lines.slice(0, -1), style };
  if (current.code.endsWith("\n") && code.startsWith(current.code.slice(0, -1))) return { lines: lines.slice(0, -2), style };
  return { lines: undefined, style };
}
