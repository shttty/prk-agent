import { useTranslation } from "react-i18next";
import { kernelDisplayText } from "../../../../../shared/kernel-output.ts";
import { TOOL_RESULT_ROWS } from "../tool-call-constants.ts";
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
  const { t } = useTranslation();
  const context = useContext(PresentationContext);
  const [result, setResult] = useState<Payload | null>(null);
  const terminal = cell.status !== "running";
  const preview = cell.output || cell.progress || "";
  const original = result ? contentText(result) : cell.originalOutput ?? preview;
  const details = isPayload(result?.details) ? result.details : undefined;
  const output = result ? kernelDisplayText(original, details?.kernelFooter, "rawBody") ?? original : preview;
  const placeholder = !terminal ? t("toolCalls.cell.waiting") : cell.status === "unknown" ? t("toolCalls.cell.unknown") : result && !cell.imageCount ? t("toolCalls.cell.empty") : "";
  const label = !terminal ? t("toolCalls.cell.log") : cell.status === "error" ? t("toolCalls.cell.error") : t("toolCalls.cell.result");
  const reason = cell.reason || (cell.status === "error" && toolFailureReason(result));
  const shapes = cell.status !== "ok" ? undefined : !result ? cell.kernelResults
    : !details?.kernelFooter || output !== original ? details?.kernelResults : undefined;
  return <ToolSectionContent label={label} text={original} preview={!result} formatted={Boolean(shapes || (result && output !== original))}
    detail={cell.imageCount ? <span data-kind="kernel-images" data-count={cell.imageCount}>{t("toolCalls.cell.images", { count: cell.imageCount })}</span> : null}>
    {reason ? <div className="pi-io-reason" data-kind="kernel-reason">{reason}</div> : null}
    {terminal && !result && cell.delivery !== "unknown" ? <FoldMore action="load-kernel-result" label={t("toolCalls.cell.load")} rest={() => context ? loadKernelResult(context.actions.api, cell) : Promise.reject(new Error(t("toolCalls.cell.unavailable")))} onExpand={(value) => setResult(isPayload(value) ? value : null)} /> : null}
    {output || placeholder ? <CodeBlock output code={output || placeholder} error={cell.status === "error"}
      active={active} query={output ? { name: "log" } : null}
      renderOutput={shapes && active ? rows => <KernelResults text={output} shapes={shapes} plain={rows} /> : undefined}
      limit={result ? Infinity : cell.status === "error" && cell.originalOutput !== undefined ? 1 : TOOL_RESULT_ROWS} /> : null}
    {cell.truncated ? <div className="pi-io-note" data-kind="kernel-truncation" data-truncated="true">{t("toolCalls.cell.truncated")}</div> : null}
    {cell.checkpoint ? <div className="pi-io-note" data-kind="kernel-checkpoint" data-step={cell.checkpoint.step}>{t("toolCalls.cell.reminder", { step: cell.checkpoint.step ?? "", time: formatElapsed(cell.checkpoint.activeMs ?? 0) })}</div> : null}
    {cell.notice && cell.delivery !== "delivered" ? <div className="pi-io-note" data-kind="kernel-notification" data-delivery={cell.delivery}>{cell.notice}</div> : null}
  </ToolSectionContent>;
}
