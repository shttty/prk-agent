import { useContext, useState } from "react";
import { PresentationContext } from "../transcript/presentation-context.ts";
import { isAtTranscriptEnd } from "../transcript/is-at-transcript-end.ts";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
type FoldMoreProps = {
  lines?: number; bytes?: number; totalLines?: number; rest?: unknown; onExpand?: (value?: unknown) => void;
  action?: string; imageIndex?: number; label?: string;
};

/** A local remainder or an on-demand loader; failed loads keep the preview and can be retried. */
export function FoldMore({ lines, bytes, totalLines, rest, onExpand, action = "expand-lines", imageIndex, label }: FoldMoreProps) {
  const context = useContext(PresentationContext);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const size = bytes === undefined ? "" : bytes < 1024 ? `${bytes} B`
    : bytes < 1024 ** 2 ? `${(bytes / 1024).toFixed(1)} KB`
    : `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  const expand = async (button: HTMLButtonElement) => {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const value = typeof rest === "function" ? await rest() : rest;
      // Sample after loading: the reader may have moved back to the input or resumed following.
      const row = visibleTailRow(button);
      if (row) context?.preserveDisclosure(row);
      onExpand?.(value);
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : "工具内容加载失败。"); }
    finally { setLoading(false); }
  };
  return <>
    <button type="button" className="pi-fold-more" data-action={action} data-image-index={imageIndex} data-hidden-lines={lines} data-total-bytes={bytes} data-status={loading ? "loading" : error ? "error" : "ready"} disabled={loading} onClick={(event) => void expand(event.currentTarget)}>
      {loading ? "正在加载…" : label ?? (bytes !== undefined ? `加载全文 · ${totalLines} 行 · ${size}` : `显示剩余 ${lines} 行`)}
    </button>
    {error ? <InlineAlert data-kind="tool-content-error" m="xs">{error}</InlineAlert> : null}
  </>;
}

function visibleTailRow(button: HTMLButtonElement) {
  const block = button.parentElement?.querySelector(":scope > [data-folded-tail]");
  const viewport = block?.closest<HTMLElement>("#transcript");
  if (!block || !viewport || isAtTranscriptEnd(viewport)) return;
  const { top } = viewport.getBoundingClientRect();
  if (block.getBoundingClientRect().top > top) return;
  // CodeBlock keys each retained row by its original index, even when identical rows wrap.
  return Array.from(block.children).find((row) => row.getBoundingClientRect().bottom > top);
}
