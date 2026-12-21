import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useTodoData } from "../../chat/extension-ui/widgets/todo/use-todo-data.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { childSessions } from "../readings/child-sessions.ts";
import { childrenSummary } from "../readings/children-summary.ts";

export type MonitorTaskCounts = { done: number; total: number; running: number; description: string };

/** The selected session's todo progress and how many of its child sessions are still at work, for the monitor toggle. */
export function useMonitorTasks(sessionId: string): MonitorTaskCounts {
  const { t } = useTranslation();
  const todo = useTodoData();
  const sessions = useWorkbench((state) => state.sessions);
  const targets = useWorkbench((state) => state.targets);
  const running = useMemo(() => childrenSummary(childSessions(sessions, sessionId, targets)).counts.running ?? 0, [sessions, sessionId, targets]);
  const done = todo?.done ?? 0;
  const total = todo?.total ?? 0;
  const parts = [total ? t("monitor.tasks.todo", { done, total }) : "", running ? t("monitor.tasks.running", { count: running }) : ""];
  return { done, total, running, description: parts.filter(Boolean).join(" · ") };
}
