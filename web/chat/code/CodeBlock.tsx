import "./code.css";
import "./log/log.css";
import { useMemo, useRef, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { TOOL_FOLD_LINES } from "../../../shared/tool-content-constants.ts";
import { FoldAnchor } from "./FoldAnchor.tsx";
import { splitRows } from "../tool-text/split-rows.ts";
import { ansiLines } from "../ansi/ansi-lines.ts";
import { stripAnsi } from "../ansi/strip-ansi.ts";
import { useHighlightedLines } from "./use-highlighted-lines.ts";
import { Segments } from "./Segments.tsx";
import { FoldMore } from "./FoldMore.tsx";
import { useFold } from "./use-fold.ts";
import type { CssVarStyle } from "../payload/css-var-style.ts";
import type { HighlightQuery } from "./code-types.ts";
import type { ToolContentPreview } from "../../../src/gateway/wire/web-types.ts";

const numberStyle = (start: number, width: number): CssVarStyle => ({ counterReset: `pi-ln ${start - 1}`, "--pi-ln-w": width });

type CodeBlockProps = Omit<ComponentPropsWithoutRef<"pre">, "children"> & {
  code: string; query?: HighlightQuery | null; mode?: "numbers" | "prompt" | "plain"; start?: number; output?: boolean;
  active?: boolean; limit?: number; error?: boolean; deferred?: ToolContentPreview; loadContent?: () => Promise<unknown>;
  renderOutput?: (rows: ReactNode[]) => ReactNode;
};
/**
 * mode "numbers": dark line-number gutter starting at `start`; "prompt": `$` before the first line; "plain": text only.
 * `query` is `{ name }` (language name) or `{ filename }`. Long blocks show the latest `limit` rows
 * and a FoldMore; `active` false (collapsed tool row) defers syntax highlighting. `output` marks result text
 * (`.output-block`) as opposed to input (`.code-block`).
 */
export function CodeBlock({ code, query, mode = "plain", start = 1, output = false, className = "", active = true, limit = TOOL_FOLD_LINES, error, deferred, loadContent, renderOutput, ...rest }: CodeBlockProps) {
  const block = useRef<HTMLPreElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const ansi = useMemo(() => output && /[\u001B\u009B]/.test(code) ? ansiLines(code) : null, [code, output]);
  const source = ansi ? stripAnsi(code) : code;
  const { rows, trailing } = useMemo(() => splitRows(source), [source]);
  // Trailing blank lines must not displace the exception from a folded traceback.
  const last = error ? rows.findLastIndex(row => row.trim() !== "") : rows.length - 1;
  const fold = useFold(last + 1, limit, loadContent);
  const from = fold.hidden;
  const omitted = deferred ? Math.max(0, deferred.lines - rows.length - Number(trailing)) : 0;
  // Log records are independent, so folding can omit hidden rows. Source code needs the full grammar context.
  const log = query?.name === "log";
  const visibleRows = rows.slice(from);
  const { lines, style } = useHighlightedLines(log && from ? visibleRows.join("\n") : source,
    ansi && !log ? null : query, active, !output);
  // Numbered blocks keep absolute source lines. Kernel counts can include an invisible footer;
  // align those rows from the end, excluding trailing whitespace only for trimmed failures.
  const origin = mode === "numbers" ? start + omitted : -last;
  const width = String(start + omitted + rows.length - 1).length;
  const visible = visibleRows.map((row, offset) => {
    const index = from + offset;
    const styled = ansi?.[index];
    const content = styled?.some(chunk => typeof chunk !== "string") ? styled
      : <Segments segments={lines?.[log ? offset : index]} text={row} />;
    return <span key={mode === "numbers" || error ? index + origin : index} data-fold-row={index + origin} className="pi-cl">{content}{index < rows.length - 1 || trailing ? "\n" : ""}</span>;
  });
  const mixed = renderOutput && ansi && splitRows(code).rows.length !== rows.length ? undefined : renderOutput;
  return (
    <>
      {deferred ? <FoldMore key={deferred.version} lines={omitted} totalLines={deferred.lines - Number(deferred.preview.endsWith("\n"))} bytes={deferred.bytes} rest={fold.load} />
        : from ? <FoldMore lines={from} onExpand={fold.expand} /> : null}
      {mixed ? <div ref={results} className="pi-output-block output-block pi-cl-plain pi-kernel-results"
        data-total-bytes={deferred?.bytes} data-total-lines={deferred?.lines}>
        {mixed(visible)}
      </div> : <pre ref={block}
        className={`${output ? "pi-output-block output-block" : "pi-code-block code-block"} pi-cl-${mode}${className ? ` ${className}` : ""}`}
        style={{ ...(mode === "numbers" ? numberStyle(origin + from, width) : undefined), ...style }}
        data-total-bytes={deferred?.bytes}
        data-total-lines={deferred?.lines}
        {...rest}
      >
        {visible}
      </pre>}
      <FoldAnchor block={mixed ? results : block} rows={rows} origin={origin} expanded={fold.expanded && !deferred} full={limit === Infinity} />
    </>
  );
}
