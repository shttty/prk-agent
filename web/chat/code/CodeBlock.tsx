import "./code.css";
import { Component, useMemo, useRef, type ComponentPropsWithoutRef, type ContextType, type RefObject } from "react";
import type { ReactNode } from "react";
import { PresentationContext } from "../transcript/presentation-context.ts";
import { isAtTranscriptEnd } from "../transcript/is-at-transcript-end.ts";
import { TOOL_FOLD_LINES } from "../tool-text/tool-text-constants.ts";
import { splitRows } from "../tool-text/split-rows.ts";
import { ansiLines } from "../ansi/ansi-lines.ts";
import { stripAnsi } from "../ansi/strip-ansi.ts";
import { useHighlightedLines } from "./use-highlighted-lines.ts";
import { Segments } from "./Segments.tsx";
import { FoldMore } from "./FoldMore.tsx";
import { useFold } from "./use-fold.ts";
import type { CssVarStyle } from "../payload/css-var-style.ts";
import type { DeferredContent, HighlightQuery } from "./code-types.ts";

const numberStyle = (start: number, width: number): CssVarStyle => ({ counterReset: `pi-ln ${start - 1}`, "--pi-ln-w": width });

type CodeBlockProps = Omit<ComponentPropsWithoutRef<"pre">, "children"> & {
  code: string; query?: HighlightQuery | null; mode?: "numbers" | "prompt" | "plain"; start?: number; output?: boolean;
  active?: boolean; limit?: number; tail?: boolean; deferred?: DeferredContent; loadContent?: () => Promise<unknown>;
  kernelBody?: "preview" | "full";
  renderOutput?: (rows: ReactNode[]) => ReactNode;
};
/**
 * mode "numbers": dark line-number gutter starting at `start`; "prompt": `$` before the first line; "plain": text only.
 * `query` is `{ name }` (language name) or `{ filename }`. Long blocks show `limit` rows (the last rows for `tail`)
 * and a FoldMore; `active` false (collapsed tool row) defers syntax highlighting. `output` marks result text
 * (`.output-block`) as opposed to input (`.code-block`).
 */
export function CodeBlock({ code, query, mode = "plain", start = 1, output = false, className = "", active = true, limit = TOOL_FOLD_LINES, tail = false, kernelBody, deferred, loadContent, renderOutput, ...rest }: CodeBlockProps) {
  const block = useRef<HTMLPreElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const ansi = useMemo(() => output && /[\u001B\u009B]/.test(code) ? ansiLines(code) : null, [code, output]);
  const source = ansi ? stripAnsi(code) : code;
  const lines = useHighlightedLines(source, ansi ? null : query, active);
  const { rows, trailing } = useMemo(() => splitRows(source), [source]);
  const fold = useFold(rows.length, limit);
  // For deferred results the Gateway already chose the preview window.
  const from = tail && !deferred ? fold.hidden : 0;
  // Gateway trims the error tail before bounding it. Original line counts include the footer.
  const end = tail ? rows.findLastIndex((row) => row.trim() !== "") : 0;
  const width = String(start + rows.length - 1).length;
  const visible = rows.slice(from, from + fold.shown).map((row, offset) => {
    const index = from + offset;
    return <span key={index - end} className="pi-cl">{ansi ? ansi[index] : <Segments segments={lines?.[index]} text={row} />}{index < rows.length - 1 || trailing ? "\n" : ""}</span>;
  });
  return (
    <>
      {renderOutput && !tail && (!ansi || splitRows(code).rows.length === rows.length) ? <div ref={results} className="pi-output-block output-block pi-cl-plain pi-kernel-results"
        data-total-bytes={deferred?.bytes} data-total-lines={deferred?.lines}>
        {renderOutput(visible)}
      </div> : <pre ref={block}
        className={`${output ? "pi-output-block output-block" : "pi-code-block code-block"} pi-cl-${mode}${className ? ` ${className}` : ""}`}
        style={mode === "numbers" ? numberStyle(start + from, width) : undefined}
        data-total-bytes={deferred?.bytes}
        data-total-lines={deferred?.lines}
        {...rest}
      >
        {visible}
      </pre>}
      {tail || renderOutput ? <OutputAnchor block={tail ? block : results} rows={rows} from={from} end={end}
        tail={tail} hidden={fold.hidden} kernelBody={tail ? kernelBody : deferred ? "preview" : "full"} /> : null}
      {deferred ? <FoldMore key={deferred.version} lines={Math.max(0, deferred.lines - rows.length)} totalLines={deferred.lines} bytes={deferred.bytes} rest={loadContent} onExpand={fold.expand} />
        : fold.hidden ? <FoldMore lines={fold.hidden} label={from ? `显示前 ${from} 行` : undefined} onExpand={fold.expand} /> : null}
    </>
  );
}

type AnchorProps = Pick<CodeBlockProps, "kernelBody"> & {
  block: RefObject<HTMLElement | null>; rows: string[]; from: number; end: number; tail: boolean; hidden: number;
};
type Reading = { node: Element; top: number };

// Loading the tool cache can commit before the button's promise resumes. Sample the reader
// immediately before React updates the output, not at click time or after the fetch.
class OutputAnchor extends Component<AnchorProps, unknown, Reading | null> {
  static contextType = PresentationContext;
  declare context: ContextType<typeof PresentationContext>;

  getSnapshotBeforeUpdate(previous: AnchorProps): Reading | null {
    const loaded = previous.kernelBody === "preview" && this.props.kernelBody === "full";
    const unfolded = this.props.tail ? previous.from > 0 && this.props.from === 0
      : previous.hidden > 0 && this.props.hidden === 0;
    if (!loaded && !unfolded) return null;
    const block = previous.block.current;
    const viewport = block?.closest<HTMLElement>("#transcript");
    if (!block || !viewport || isAtTranscriptEnd(viewport)) return null;
    const { top, bottom } = viewport.getBoundingClientRect();
    const rect = block.getBoundingClientRect();
    // Mixed results grow below their preview, but loading the tool summary can shift the whole block.
    if (!this.props.tail) return rect.bottom > top && rect.top < bottom ? { node: block, top: rect.top } : null;
    if (rect.top > top) return null;
    for (const [offset, node] of Array.from(block.children).entries()) {
      const box = node.getBoundingClientRect();
      if (box.bottom <= top || box.top >= bottom) continue;
      const index = previous.from + offset;
      const next = this.props.end + (index - previous.end);
      // Only validate the fixed coordinate: a byte-clipped first row or compacted line may not survive.
      if (next < this.props.from || previous.rows[index]?.trimEnd() !== this.props.rows[next]?.trimEnd()) continue;
      return { node, top: box.top };
    }
    return null;
  }

  componentDidUpdate(_previous: AnchorProps, _state: unknown, reading: Reading | null) {
    if (reading?.node.isConnected) this.context?.preserveDisclosure(reading.node, reading.top);
  }

  render() { return null; }
}
