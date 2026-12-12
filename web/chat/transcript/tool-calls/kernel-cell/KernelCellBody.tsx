import { kernelDisplayText, KERNEL_FAILURE_LINES } from "../../../../../shared/kernel-output.ts";
import { useContext, useState } from "react";
import type { KernelCellView } from "./kernel-cell-presentation.ts";
import { isPayload } from "../../../payload/is-payload.ts";
import type { Payload } from "../../../payload/is-payload.ts";
import { PresentationContext } from "../../presentation-context.ts";
import { CodeBlock } from "../../../code/CodeBlock.tsx";
import { KernelResults } from "./KernelResults.tsx";
import { FoldMore } from "../../../code/FoldMore.tsx";
import { formatElapsed } from "../format-elapsed.ts";
import { contentText } from "../../../../workbench/payloads/content-text.ts";
import { loadKernelResult } from "./load-kernel-result.ts";
import { ToolSectionContent } from "../body/ToolSectionContent.tsx";
import { toolFailureReason } from "../tool-failure-reason.ts";

type KernelCellBodyProps = { cell: KernelCellView; active: boolean };

export function KernelCellBody({ cell, active }: KernelCellBodyProps) {
  const context = useContext(PresentationContext);
  const [result, setResult] = useState<Payload | null>(null);
  const terminal = cell.status !== "running";
  const preview = cell.output || cell.progress || "";
  const original = result ? contentText(result) : cell.originalOutput ?? preview;
  const details = isPayload(result?.details) ? result.details : undefined;
  const output = result ? kernelDisplayText(original, details?.kernelFooter, "rawBody") ?? original : preview;
  const placeholder = !terminal ? "正在等待执行结果…" : cell.status === "unknown" ? "执行结果未知。" : result && !cell.imageCount ? "（暂无输出）" : "";
  const label = !terminal ? "运行日志" : cell.status === "error" ? "错误输出" : "执行结果";
  const reason = cell.reason || (cell.status === "error" && toolFailureReason(result));
  const shapes = cell.status !== "ok" ? undefined : !result ? cell.kernelResults
    : !details?.kernelFooter || output !== original ? details?.kernelResults : undefined;
  return <ToolSectionContent label={label} text={original} preview={!result} formatted={Boolean(shapes || (result && output !== original))}
    detail={cell.imageCount ? <span data-kind="kernel-images" data-count={cell.imageCount}>{cell.imageCount} 张图片</span> : null}>
    {reason ? <div className="pi-io-reason" data-kind="kernel-reason">{reason}</div> : null}
    {output || placeholder ? <CodeBlock output code={output || placeholder} tail={cell.status === "error"}
      renderOutput={shapes && active ? rows => <KernelResults text={output} shapes={shapes} plain={rows} /> : undefined}
      kernelBody={cell.tailPreview && !result ? "preview" : result && output !== original ? "full" : undefined}
      limit={result ? Infinity : cell.status === "error" && cell.originalOutput !== undefined ? KERNEL_FAILURE_LINES : undefined} /> : null}
    {terminal && !result && cell.delivery !== "unknown" ? <FoldMore action="load-kernel-result" label="加载最终结果" rest={() => context ? loadKernelResult(context.actions.api, cell) : Promise.reject(new Error("执行结果暂不可用。"))} onExpand={(value) => setResult(isPayload(value) ? value : null)} /> : null}
    {cell.truncated ? <div className="pi-io-note" data-kind="kernel-truncation" data-truncated="true">输出已截断</div> : null}
    {cell.checkpoint ? <div className="pi-io-note" data-kind="kernel-checkpoint" data-step={cell.checkpoint.step}>运行提醒 {cell.checkpoint.step} · 已执行 {formatElapsed(cell.checkpoint.activeMs ?? 0)}</div> : null}
    {cell.notice && cell.delivery !== "delivered" ? <div className="pi-io-note" data-kind="kernel-notification" data-delivery={cell.delivery}>{cell.notice}</div> : null}
  </ToolSectionContent>;
}
