import { useTranslation } from "react-i18next";
import "./turns.css";
import { Children, useContext } from "react";
import type { ReactNode } from "react";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import { Button } from "@mantine/core";
import { currentRunStage } from "../../composer/run-stage/current-run-stage.ts";
import { useTicker } from "../tool-calls/use-ticker.ts";
import { saveDisclosure } from "../presentation/save-disclosure.ts";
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
export function TurnProcess({ groupKey, indices, children }: { groupKey: string; indices: number[]; children?: ReactNode }) {
  const { t } = useTranslation();
  const message = useContext(TurnContext);
  const context = useContext(PresentationContext);
  const parts = message?.content ?? [];
  const tools = indices.map((index) => parts[index]).filter((part) => part?.type === "tool-call");
  const whole = groupKey === "process";
  const steps = groupKey === "steps";
  const expanded = groupKey === "expanded";
  const interim = groupKey.startsWith("interim:");
  const sessionId = context?.sessionId;
  const outcome = useWorkbench<ReturnType<typeof toolState> | number>((store) => {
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
    const failed = states.indexOf("error");
    if (failed !== -1) return failed;
    if (states.includes("running") || (whole && message?.status?.type === "running")) return "running";
    if (states.includes("unknown")) return "unknown";
    if (states.includes("interrupted")) return "interrupted";
    return states.includes("pending") ? "pending" : "done";
  });
  const failed = typeof outcome === "number" ? tools[outcome] : undefined;
  const bare = (!failed && isSingleTool(indices, parts)) || (steps && !tools.length);
  const state = typeof outcome === "number" ? "error" : outcome;
  const running = state === "running";
  const live = running || message?.status?.type === "running";
  const custom = message?.metadata.custom ?? {};
  const stage = useWorkbench(store => running && !bare && !expanded ? currentRunStage(store)?.text : undefined);
  const allTools = parts.filter(part => part.type === "tool-call");
  const fullTurn = whole || (tools.length > 0 && tools.length === allTools.length);
  const started = fullTurn && custom.turnStartedAt && (running || custom.finalAnswerParts) ? custom.turnStartedAt : tools[0]?.timing?.startedAt;
  const now = useTicker(running && !bare && !expanded && started !== undefined);
  const finished = fullTurn && custom.finalAnswerParts && custom.turnStartedAt ? custom.answerAt : tools.at(-1)?.timing?.completedAt;
  const workMs = Number(running ? now : finished) - Number(started);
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
  const region = live && (steps || whole || expanded) ? { role: "region", "aria-label": t("transcript.process.region") } : undefined;
  if (expanded) {
    // In the expanded presets only adjacent calls share a fold. Thoughts remain their own rows.
    const rows = Children.toArray(children);
    const groups = turnGrouping(indices.flatMap((i) => parts[i] ?? []), "segmented", { groupThinking: false });
    return <div {...region}>{groups.map(({ groupKey: key, indices: offsets }) => {
      const content = offsets.map((i) => rows[i]);
      if (!key) return content;
      return <TurnProcess key={key} groupKey={key} indices={offsets.flatMap((i) => indices[i] ?? [])}>{content}</TurnProcess>;
    })}</div>;
  }
  const body = <div {...region} className={bare ? undefined : "pi-turn-steps"}>{children}</div>;
  // Keep the same parents when a second call streams in: remounting loses focus and the input/output folds.
  if (bare) return <details {...details}><summary hidden />{body}</details>;
  const count = tools.length ? t("transcript.process.calls", { count: tools.length }) : "";
  const verb = failed ? t("transcript.process.failedStep", { number: allTools.findIndex(part => part.toolCallId === failed.toolCallId) + 1 })
    : stage || t(({ running: "transcript.process.running", interrupted: "transcript.process.interrupted", error: "transcript.process.error", unknown: "transcript.process.unknown", pending: "transcript.process.pending", done: "transcript.process.done" } as const)[state]);
  const time = Number.isFinite(workMs) && workMs > 0 ? ` ${formatWorkTime(workMs)}` : "";
  const label = interim ? t("transcript.process.interim") : count ? t("transcript.process.summary", { verb, time, calls: count }) : `${verb}${time}`;
  return (
    <details className="pi-turn-process" {...details} data-turn-fold={whole ? "whole" : interim ? "interim" : "segmented"} data-state={state}>
      <summary className="pi-turn-summary" onClick={toggle}>
        <IconChevronRight className="pi-turn-caret" size={16} stroke={2.2} aria-hidden="true" />
        {running ? <StatusDot tone="run" size={7} /> : null}
        <span className="pi-turn-label">{label}</span>
        {failed && <Button size="compact-xs" variant="subtle" c="var(--pi-danger)" data-action="locate-failed-step" onClick={event => {
          event.preventDefault();
          event.stopPropagation();
          const group = event.currentTarget.closest("details");
          const toolKey = presentationKey(sessionId, failed.toolCallId);
          const tool = group?.querySelector<HTMLElement>(`[data-tool-key="${CSS.escape(toolKey)}"]`);
          if (!tool) return;
          context?.preserveDisclosure(event.currentTarget);
          saveDisclosure(context?.actions, key, true);
          if (tool instanceof HTMLDetailsElement) saveDisclosure(context?.actions, toolKey, true);
          requestAnimationFrame(() => {
            const target = tool.querySelector<HTMLElement>(":scope > summary") ?? tool;
            target.focus({ preventScroll: true });
            target.scrollIntoView({ block: "center", behavior: "instant" });
          });
        }}>{t("transcript.process.locate")}</Button>}
      </summary>
      {body}
    </details>
  );
}
