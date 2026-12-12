import "./turns.css";
import { Children, useContext } from "react";
import type { ReactNode } from "react";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import { kernelCellSelectors } from "../tool-calls/kernel-cell/kernel-cell-selectors.ts";
import { kernelCellPresentation } from "../tool-calls/kernel-cell/kernel-cell-presentation.ts";
import { toolState } from "../tool-calls/tool-state.ts";
import StatusDot from "../../../design-system/status-dot/StatusDot.tsx";
import { IconChevronRight } from "@tabler/icons-react";
import { safeText } from "../../../workbench/payloads/safe-text.js";
import { PresentationContext } from "../presentation-context.ts";
import { presentationKey } from "../presentation/presentation-key.ts";
import { readDisclosure } from "../presentation/read-disclosure.ts";
import { useProcessDisclosure } from "../presentation/use-process-disclosure.ts";
import { TurnContext } from "./turn-context.ts";
import { formatWorkTime } from "./format-work-time.ts";
import { isSingleTool } from "./is-single-tool.ts";
import { turnGrouping } from "./turn-grouping.ts";
import { ProcessViewport } from "./ProcessViewport.tsx";
export function TurnProcess({ groupKey, indices, children }: { groupKey: string; indices: number[]; children?: ReactNode }) {
  const message = useContext(TurnContext);
  const context = useContext(PresentationContext);
  const parts = message?.content ?? [];
  const tools = indices.map((index) => parts[index]).filter((part) => part?.type === "tool-call");
  const whole = groupKey === "process";
  const steps = groupKey === "steps";
  const expanded = groupKey === "expanded";
  const bare = isSingleTool(indices, parts) || (steps && !tools.length);
  const interim = groupKey.startsWith("interim:");
  const sessionId = context?.sessionId;
  const state = useWorkbench<ReturnType<typeof toolState>>((store) => {
    const states = tools.map((part) => {
      if (part.toolName !== "kernel_code") return toolState(part);
      const { toolCallId } = part;
      const select = kernelCellSelectors(sessionId, toolCallId);
      const delivery = select.delivery(store);
      const active = select.active(store);
      const finished = select.event(store, "finished", delivery ?? active);
      const checkpoint = !delivery && !active && !finished ? select.event(store, "checkpoint", undefined) : undefined;
      return toolState(part, kernelCellPresentation({ sessionId, toolCallId, delivery, active, finished, checkpoint }));
    });
    if (steps && states.includes("error")) return "error";
    if (states.includes("running") || (whole && message?.status?.type === "running")) return "running";
    if (states.includes("error")) return "error";
    if (states.includes("unknown")) return "unknown";
    if (states.includes("interrupted")) return "interrupted";
    return states.includes("pending") ? "pending" : "done";
  });
  const running = state === "running";
  const live = running || message?.status?.type === "running";
  const custom = message?.metadata.custom ?? {};
  const workMs = Number(custom.answerAt) - Number(custom.turnStartedAt);
  const turnId = `turn:${safeText(message?.id)}`;
  // The message gets its history ID on settlement, but the first call already has its final ID.
  const segment = `segment:${encodeURIComponent(steps ? `steps:${tools[0]?.toolCallId}` : groupKey)}`;
  const key = presentationKey(sessionId, whole ? turnId : steps ? segment : `${turnId}:${segment}`);
  const openedTools = context?.openedTools;
  const childOpen = tools.some(({ toolCallId }) => readDisclosure(openedTools, presentationKey(context?.sessionId, toolCallId), { fallbackId: toolCallId }));
  const unfinished = message?.status?.type === "running" || !custom.finalAnswerParts;
  const autoOpen = whole ? running || !custom.finalAnswerParts : state !== "done" || (steps && unfinished);
  const requested = readDisclosure(openedTools, key, {
    fallbackId: whole ? turnId : undefined,
    defaultOpen: !interim && Boolean(context?.expandTools || childOpen || autoOpen),
  });
  const { details, toggle } = useProcessDisclosure(key, bare || requested, live && (steps || whole));
  if (expanded) {
    // In the expanded presets only adjacent calls share a fold. Thoughts remain their own rows.
    const rows = Children.toArray(children);
    const groups = turnGrouping(indices.flatMap((i) => parts[i] ?? []), "segmented", { groupThinking: false });
    return <ProcessViewport live={live}>{groups.map(({ groupKey: key, indices: offsets }) => {
      const content = offsets.map((i) => rows[i]);
      if (!key) return content;
      return <TurnProcess key={key} groupKey={key} indices={offsets.flatMap((i) => indices[i] ?? [])}>{content}</TurnProcess>;
    })}</ProcessViewport>;
  }
  const body = steps || whole ? <ProcessViewport live={live} open={details.open} grouped={!bare}>{children}</ProcessViewport>
    : <div className={bare ? undefined : "pi-turn-steps"}>{children}</div>;
  // Keep the same parents when a second call streams in: remounting loses focus and the input/output folds.
  if (bare) return <details {...details}><summary hidden />{body}</details>;
  const count = tools.length ? `${tools.length} 次工具调用` : "";
  const verb = { running: "正在处理", interrupted: "已中断", error: "有失败", unknown: "结果未知", pending: "等待结果", done: "已处理" }[state];
  const time = whole && !running && Number.isFinite(workMs) && workMs > 0 ? ` ${formatWorkTime(workMs)}` : "";
  const label = interim ? "中间正文" : !whole && state === "done" ? count : `${verb}${time}${count ? ` · ${count}` : ""}`;
  return (
    <details className="pi-turn-process" {...details} data-turn-fold={whole ? "whole" : interim ? "interim" : "segmented"} data-state={state}>
      <summary className="pi-turn-summary" onClick={toggle}>
        <IconChevronRight className="pi-turn-caret" size={16} stroke={2.2} aria-hidden="true" />
        {running ? <StatusDot tone="run" size={7} /> : null}
        <span className="pi-turn-label">{label}</span>
      </summary>
      {body}
    </details>
  );
}
