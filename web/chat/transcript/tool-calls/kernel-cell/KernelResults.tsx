import type { ReactNode } from "react";
import { Flex } from "@mantine/core";
import { kernelResults, type KernelRow, type KernelShape } from "../../../../../shared/kernel-results.ts";
import { Segments } from "../../../code/Segments.tsx";
import { useHighlightedLines } from "../../../code/use-highlighted-lines.ts";
import { splitRows } from "../../../tool-text/split-rows.ts";
import { StructuredResult } from "../body/StructuredResult.tsx";

type KernelResultsProps = { text: string; shapes: unknown; plain: ReactNode[] };

/** CodeBlock owns the single fold and the ANSI state across all streams. Locate its rows in raw text. */
export function KernelResults({ text, shapes, plain }: KernelResultsProps) {
  const { rows, trailing } = splitRows(text);
  const starts = new Map<number, number>();
  let offset = 0;
  for (const [index, row] of rows.slice(-plain.length).entries()) {
    starts.set(offset, index);
    offset += row.length + 1;
  }
  const from = text.length - offset + Number(!trailing);
  const parts = kernelResults(text, shapes, from);
  if (!parts) return plain;
  const nodes: ReactNode[] = [];
  let next = 0;
  for (const { start, end, shape } of parts) {
    const first = starts.get(start);
    if (first === undefined) return plain;
    const lines = text.slice(from + start, from + end).split("\n");
    if (first > next) nodes.push(<div key={next}>{plain.slice(next, first)}</div>);
    next = first + lines.length;
    const source = plain.slice(first, next);
    const origin = first + 1 - plain.length;
    nodes.push(<div key={first} data-result={shape.kind} data-fold-row={shape.kind === "value" ? origin : undefined}>
      {shape.kind === "value" ? <StructuredResult value={shape.tuple === "root" ? [shape.value] : shape.value}
        positional={shape.tuple ? "tuple" : "array"} />
        : shape.kind === "bash" ? <ShellOutput shape={shape} source={source} />
        : <FileOutput shape={shape} source={source} lines={lines} origin={origin} />}
    </div>);
  }
  if (next < plain.length) nodes.push(<div key={next}>{plain.slice(next)}</div>);
  return nodes;
}

type ShellOutputProps = { shape: Extract<KernelShape, { kind: "bash" }>; source: ReactNode[] };
function ShellOutput({ shape, source }: ShellOutputProps) {
  const { stderr, exit, code, timedOut } = shape;
  return <>
    {source.slice(0, stderr ?? exit)}
    {stderr !== undefined ? <div data-stream="stderr">{source.slice(stderr, exit)}</div> : null}
    {exit !== undefined ? <div data-stream="exit" data-failed={Boolean(code || timedOut)}>{source[exit]}</div> : null}
  </>;
}

type FileOutputProps = { shape: Extract<KernelShape, { rows: KernelRow[] }>; source: ReactNode[]; lines: string[]; origin: number };
function FileOutput({ shape, source, lines, origin }: FileOutputProps) {
  if (lines.some(line => /[\u001B\u009B]/.test(line))) return source;
  const { rows } = shape;
  const nodes: ReactNode[] = [];
  let path = shape.path;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const line = lines[i] ?? "";
    if (!row || row[0] === "text") nodes.push(source[i]);
    else if (row[0] === "file") {
      path = row[1];
      nodes.push(<div key={`file-${i}`} className="pi-kernel-path">{source[i]}</div>);
    } else if (row[0] === "find") {
      const [, kind, size, date] = row;
      const at = kind + size + date;
      nodes.push(<Flex key={`find-${i}`} data-fold-row={origin + i} wrap="wrap" className="pi-kernel-entry">
        <span>{line.slice(0, kind)}</span><span>{line.slice(kind, kind + size)}</span>
        <span>{line.slice(kind + size, at)}</span><span>{line.slice(at)}</span>
      </Flex>);
    } else if (row[0] === "path") nodes.push(<div key={`path-${i}`} className="pi-kernel-path">{source[i]}</div>);
    else {
      const begin = i;
      const code = [];
      while (i < rows.length) {
        const mark = rows[i];
        if (!mark || mark[0] === "find" || typeof mark[1] !== "number") break;
        const raw = lines[i++] ?? "";
        code.push({ tag: mark[0], number: mark[2], prefix: raw.slice(0, mark[1]), text: raw.slice(mark[1]) });
      }
      nodes.push(<FileLines key={`lines-${begin}`} code={code} path={path} origin={origin + begin} />);
      i--;
    }
  }
  return <>{nodes}{source.slice(rows.length)}</>;
}

type FileLinesProps = { code: { tag: string; number?: number; prefix: string; text: string }[]; path?: string; origin: number };
function FileLines({ code, path, origin }: FileLinesProps) {
  const lines = useHighlightedLines(code.map(row => row.text).join("\n"), path ? { filename: path } : null, true);
  const width = Math.max(...code.map(row => row.prefix.length));
  return code.map(({ tag, number, prefix, text }, index) => (
    <Flex key={index} data-fold-row={origin + index} data-mark={tag} data-n={number} className="pi-kernel-line">
      <Flex component="span" w={`${width}ch`} justify="flex-end" flex="none">{prefix}</Flex>
      <span className="pi-cl"><Segments segments={lines?.[index]} text={text} />{"\n"}</span>
    </Flex>
  ));
}
