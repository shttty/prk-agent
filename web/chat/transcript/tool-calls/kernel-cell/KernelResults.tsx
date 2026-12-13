import type { ReactNode } from "react";
import { Flex } from "@mantine/core";
import { kernelResults, type KernelRow, type KernelShape } from "../../../../../shared/kernel-results.ts";
import { Segments } from "../../../code/Segments.tsx";
import type { HighlightedLine } from "../../../code/code-types.ts";
import { useHighlightedLines } from "../../../code/use-highlighted-lines.ts";
import { splitRows } from "../../../tool-text/split-rows.ts";
import { StructuredResult } from "../body/StructuredResult.tsx";

type KernelResultsProps = { text: string; shapes: unknown; plain: ReactNode[] };

/** CodeBlock owns the single fold and the ANSI state across all streams. Locate its rows in raw text. */
export function KernelResults({ text, shapes, plain }: KernelResultsProps) {
  const { rows } = splitRows(text);
  const hidden = rows.length - plain.length;
  // A local fold hides rows, not their syntax context. Remote previews already start at their own offset.
  const parts = kernelResults(text, shapes);
  if (!parts) return plain;
  const nodes: ReactNode[] = [];
  let next = 0, row = 0, offset = 0;
  for (const { start, end, shape } of parts) {
    while (offset < start && row < rows.length) offset += (rows[row++] ?? "").length + 1;
    if (offset !== start) return plain;
    const first = row - hidden;
    if (first < 0 && (!("rows" in shape) || first + shape.rows.length <= 0)) continue;
    const lines = text.slice(start, end).split("\n");
    if (first > next) nodes.push(<div key={next}>{plain.slice(next, first)}</div>);
    next = first + lines.length;
    const source = plain.slice(Math.max(0, first), next);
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
  const hidden = lines.length - source.length;
  // Discontinuous hits and diff hunks still share a single gutter.
  const width = Math.max(...rows.map(row => {
    if (row[0] === "count") return row[1];
    return row[0] !== "find" && row[2] !== undefined ? String(row[2]).length : 0;
  }));
  const nodes: ReactNode[] = [];
  let path = shape.path;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const line = lines[i] ?? "";
    if (row?.[0] === "file") path = row[1];
    if (i < hidden && (!row || row[0] === "find" || typeof row[1] !== "number")) continue;
    const original = source[i - hidden];
    if (!row || row[0] === "text") nodes.push(original);
    else if (row[0] === "file") {
      nodes.push(<div key={`file-${i}`} className="pi-kernel-path">{original}</div>);
    } else if (row[0] === "find") {
      const [, kind, size, date] = row;
      const at = kind + size + date;
      nodes.push(<Flex key={`find-${i}`} data-fold-row={origin + i} wrap="wrap" className="pi-kernel-entry">
        <span>{line.slice(0, kind)}</span><span>{line.slice(kind, kind + size)}</span>
        <span>{line.slice(kind + size, at)}</span><span>{line.slice(at)}</span>
      </Flex>);
    } else if (row[0] === "path") nodes.push(<div key={`path-${i}`} className="pi-kernel-path">{original}</div>);
    else {
      const begin = i;
      const code: FileLine[] = [];
      let next: number | undefined;
      while (i < rows.length) {
        const mark = rows[i];
        if (!mark || mark[0] === "find" || typeof mark[1] !== "number") break;
        if (mark[0] !== "-" && mark[2] !== undefined) {
          if (next !== undefined && mark[2] !== next) break;
          next = mark[2] + 1;
        }
        const raw = lines[i++] ?? "";
        const count = mark[0] === "count" ? raw.slice(0, mark[1]) : undefined;
        code.push({ tag: mark[0], number: mark[2], count, text: raw.slice(mark[1]) });
      }
      if (i > hidden) nodes.push(<FileLines key={`lines-${begin}`} code={code} path={path} width={width}
        origin={origin + begin} hidden={Math.max(0, hidden - begin)} />);
      i--;
    }
  }
  return <>{nodes}{source.slice(rows.length - hidden)}</>;
}

type FileLine = { tag: string; number?: number; count?: string; text: string };
type FileLinesProps = { code: FileLine[]; path?: string; origin: number; hidden: number; width: number };

function FileLines({ code, path, origin, hidden, width }: FileLinesProps) {
  const current = code.filter(row => row.tag !== "-");
  const query = path ? { filename: path } : null;
  const { lines, style } = useHighlightedLines(current.map(row => row.text).join("\n"), query, true, false);
  const result: ReactNode[] = [];
  let right = 0;
  for (let i = 0; i < code.length; i++) {
    const row = code[i];
    if (!row) continue;
    if (row.tag === "-") {
      // Kernel context numbers refer to the new file only. No old-side hunk bounds are available.
      const begin = i;
      while (code[i + 1]?.tag === "-" && code[i + 1]?.number === (code[i]?.number ?? 0) + 1) i++;
      if (i >= hidden) result.push(<DeletedLines key={begin} code={code.slice(begin, i + 1)} path={path}
        origin={origin + begin} hidden={hidden - begin} width={width} />);
    } else {
      if (i >= hidden) result.push(<FileRow key={i} row={row} index={origin + i} width={width} segments={lines?.[right]} />);
      right++;
    }
  }
  return <div style={style}>{result}</div>;
}

function DeletedLines({ code, path, origin, hidden, width }: FileLinesProps) {
  const { lines, style } = useHighlightedLines(code.map(row => row.text).join("\n"), path ? { filename: path } : null, true, false);
  return <div style={style}>{code.map((row, i) => i < hidden ? null
    : <FileRow key={i} row={row} index={origin + i} width={width} segments={lines?.[i]} />)}</div>;
}

type FileRowProps = { row: FileLine; index: number; width: number; segments?: HighlightedLine };

function FileRow({ row: { tag, number, count, text }, index, width, segments }: FileRowProps) {
  return <Flex data-fold-row={index} data-mark={tag} data-n={number} className="pi-kernel-line">
    <Flex component="span" w={`${width}ch`} justify="flex-end" flex="none">{number ?? count}</Flex>
    <span className="pi-cl"><Segments segments={segments} text={text} />{"\n"}</span>
  </Flex>;
}
