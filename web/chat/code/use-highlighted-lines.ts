import type { BundledLanguage } from "shiki/langs";
import { useEffect, useRef, useState } from "react";
import { useComputedColorScheme } from "@mantine/core";
import { resolveDisplayLanguage } from "./resolve-display-language.ts";
import { connectHighlighter } from "./connect-highlighter.ts";
import { openShiki } from "./shiki/open-shiki.ts";
import type { ShikiSnapshot } from "./shiki/shiki-types.ts";
import type { HighlightedLines, HighlightQuery } from "./code-types.ts";

export function useHighlightedLines(code: string, query: HighlightQuery | null | undefined, active: boolean, mutable: boolean) {
  const language = active ? resolveDisplayLanguage(query) : undefined;
  const source = useSourceLines(code, language === "log" ? undefined : language, mutable);
  const log = language === "log" ? code : "";
  const [output, setOutput] = useState<{ text: string; lines: HighlightedLines }>();
  useEffect(() => {
    if (!log) return;
    const channel = connectHighlighter(reply => {
      if ("log" in reply) setOutput({ text: log, lines: reply.log });
    });
    channel.send({ log });
    return channel.close;
  }, [log]);
  if (log) return { lines: output?.text === log ? output.lines : undefined, style: undefined };
  return source;
}

type Result = { language: BundledLanguage; scheme: string; code: string; snapshot: ShikiSnapshot };

function useSourceLines(code: string, language: BundledLanguage | undefined, mutable: boolean) {
  const scheme = useComputedColorScheme("light", { getInitialValueInEffect: false });
  const [result, setResult] = useState<Result>();
  const current = result && result.language === language && result.scheme === scheme ? result : undefined;
  const submit = useRef<((text: string) => void) | null>(null);
  // Release static documents once painted. Streams keep the same worker document, even through a deletion.
  const needed = mutable || (code && current?.code !== code) ? language : undefined;
  useEffect(() => {
    if (!needed) return;
    let previous = "";
    const doc = openShiki(needed, scheme, snapshot => setResult({ language: needed, scheme, code: previous, snapshot }));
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
