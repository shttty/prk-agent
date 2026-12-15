import { useTranslation } from "react-i18next";
import type { MouseEvent } from "react";
import type { BackgroundTask } from "./background-task-types.ts";
import { Button } from "@mantine/core";
import { IconBrandPython, IconTerminal2 } from "@tabler/icons-react";
import { formatElapsed } from "../transcript/tool-calls/format-elapsed.ts";
import { stopEvidence } from "./stop-evidence.ts";

const STEP_LABELS = { timer: "backgroundTasks.step.timer", socket: "backgroundTasks.step.socket", child: "backgroundTasks.step.child", task: "backgroundTasks.step.task", inject: "backgroundTasks.step.inject", syscall: "backgroundTasks.step.syscall", parameters: "backgroundTasks.step.parameters", trace: "backgroundTasks.step.trace", isolated: "backgroundTasks.step.isolated" } as const;

/** One expanded row: name, mode, elapsed, where a stopping cell is held, view and interrupt. */
type BackgroundTaskRowProps = { task: BackgroundTask; elapsed: number; canView: boolean; canInterrupt: boolean; onView: (event: MouseEvent<HTMLButtonElement>) => void; onInterrupt: () => void };

export function BackgroundTaskRow({ task, elapsed, canView, canInterrupt, onView, onInterrupt }: BackgroundTaskRowProps) {
  const { t } = useTranslation();
  const kernel = task.kind === "kernel" ? task : null;
  const Icon = kernel ? IconBrandPython : IconTerminal2;
  const held = kernel ? stopEvidence(kernel) : null;
  const steps: Partial<Record<string, (typeof STEP_LABELS)[keyof typeof STEP_LABELS]>> = STEP_LABELS;
  const step = held && steps[held.latest.step];
  const stopping = task.status === "stopping";
  return <li data-task-kind={task.kind} data-task-id={task.id} data-task-name={task.displayName}
    data-kernel-id={kernel?.kernelId} data-cell-id={kernel?.cellId} data-waiting-ask={task.waitingForAsk ? "true" : undefined}
    data-status={kernel ? kernel.status : "running"} data-mode={kernel?.mode} data-language={kernel?.language}
    data-blocked-step={held?.latest.step} data-blocked-status={held?.latest.status} data-timer-remaining-ms={held?.timerMs}>
    <Icon className="pi-todo-icon" data-status={stopping ? "blocked" : "in_progress"} size={16} aria-hidden="true" />
    <span className="pi-background-task-text">
      <span className="pi-background-task-name" title={task.displayName}>{task.waitingForAsk ? t("backgroundTasks.row.waiting", { name: task.displayName ?? "" }) : task.displayName}</span>
      {stopping ? <span className="pi-todo-reason pi-background-task-held" title={held?.steps.map((step) => `${step.step}/${step.status}: ${step.evidence}`).join("\n")}>
        {held ? t("backgroundTasks.row.held", { step: step ? t(step) : held.latest.step }) : t("backgroundTasks.row.stopping")}{held?.timerMs !== undefined ? ` ≤ ${formatElapsed(held.timerMs)}` : ""}
      </span> : null}
    </span>
    {task.mode ? <span className="pi-todo-owner pi-background-task-mode">{task.mode}</span> : null}
    <span className="pi-background-task-time" data-elapsed-ms={elapsed}>{formatElapsed(elapsed)}</span>
    <Button size="compact-xs" variant="subtle" color="gray" data-action="view" disabled={!canView} onClick={onView}>{t("backgroundTasks.row.view")}</Button>
    <Button size="compact-xs" variant="subtle" color="gray" data-action="interrupt" disabled={!canInterrupt} onClick={onInterrupt}>{t("backgroundTasks.row.interrupt")}</Button>
  </li>;
}
