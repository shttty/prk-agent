import "./code.css";
import { useMemo, useRef } from "react";
import type { ComponentPropsWithoutRef } from "react";
import type { DiffRow, parseDiff } from "../tool-text/parse-diff.ts";
import { TOOL_FOLD_LINES } from "../../../shared/tool-content-constants.ts";
import { FoldAnchor } from "./FoldAnchor.tsx";
import { useHighlightedLines } from "./use-highlighted-lines.ts";
import { Segments } from "./Segments.tsx";
import { FoldMore } from "./FoldMore.tsx";
import { useFold } from "./use-fold.ts";
import type { CssVarStyle } from "../payload/css-var-style.ts";
import type { HighlightQuery } from "./code-types.ts";

const widthStyle = (width: number): CssVarStyle => ({ "--pi-ln-w": width });

type DiffBlockProps = ComponentPropsWithoutRef<"pre"> & { diff: NonNullable<ReturnType<typeof parseDiff>>; query?: HighlightQuery | null; active?: boolean; limit?: number };
/** Edit diff (see parseDiff): signed line numbers in the gutter, +/- tinted gently, context dimmed, `…` for skipped ranges. */
export function DiffBlock({ diff, query, className = "", active = true, limit = TOOL_FOLD_LINES, ...rest }: DiffBlockProps) {
  const block = useRef<HTMLPreElement>(null);
  const rows = useMemo(() => diff.rows.map((row) => row.text), [diff]);
  const fold = useFold(diff.rows.length, limit);
  const hunks = [];
  for (let start = 0, i = 0; i < rows.length; i++) {
    const gap = diff.rows[i]?.kind === "gap";
    if (!gap && i < rows.length - 1) continue;
    if (i >= fold.hidden) hunks.push(<Hunk key={start} rows={diff.rows.slice(start, i + 1)} start={start}
      hidden={fold.hidden} total={rows.length} query={query} active={active} />);
    start = i + 1;
  }
  return (
    <>
      {fold.hidden ? <FoldMore lines={fold.hidden} onExpand={fold.expand} /> : null}
      <pre ref={block} className={`pi-code-block code-block pi-cl-diff${className ? ` ${className}` : ""}`} style={widthStyle(diff.width)} {...rest}>
        {hunks}
      </pre>
      <FoldAnchor block={block} rows={rows} origin={0} expanded={fold.expanded} />
    </>
  );
}

type HunkProps = { rows: DiffRow[]; start: number; total: number; hidden: number; query?: HighlightQuery | null; active: boolean };

function Hunk({ rows, start, total, hidden, query, active }: HunkProps) {
  // Context feeds both versions but is displayed on the new side. A gap ends the hunk.
  const before = rows.filter(row => row.kind === "del" || row.kind === "ctx");
  const after = rows.filter(row => row.kind === "add" || row.kind === "ctx");
  const old = useHighlightedLines(before.map(row => row.text).join("\n"), query, active && rows.some(row => row.kind === "del"), false);
  const current = useHighlightedLines(after.map(row => row.text).join("\n"), query, active, false);
  let left = 0, right = 0;
  return <span className="pi-diff-hunk" style={current.style ?? old.style}>
    {rows.map((row, offset) => {
      const index = start + offset;
      const segments = row.kind === "del" ? old.lines?.[left] : current.lines?.[right];
      if (row.kind !== "add") left++;
      if (row.kind !== "del") right++;
      if (index < hidden) return null;
      return <span key={index} data-fold-row={index} className={`pi-cl is-${row.kind}`} data-n={row.label}>
        <Segments segments={segments} text={row.text} />{index < total - 1 ? "\n" : ""}
      </span>;
    })}
  </span>;
}
