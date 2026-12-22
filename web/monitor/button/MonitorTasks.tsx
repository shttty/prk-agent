import { Flex } from "@mantine/core";
import { IconGitFork, IconListCheck } from "@tabler/icons-react";
import type { MonitorTaskCounts } from "./use-monitor-tasks.ts";

type MonitorTasksProps = { tasks: MonitorTaskCounts; stacked?: boolean };

/** Todo done/total and running child sessions beside the monitor readings; nothing at all while there are neither.
 * The toggle's aria-description carries the same counts. */
export function MonitorTasks({ tasks: { done, total, running }, stacked = false }: MonitorTasksProps) {
  if (!total && !running) return null;
  const size = stacked ? 12 : 14;
  return <Flex component="span" direction={stacked ? "column" : "row"} gap={stacked ? 1 : 8} className="pi-monitor-tasks" aria-hidden="true"
    data-todo-done={total ? done : undefined} data-todo-total={total || undefined} data-running-children={running || undefined}>
    {total > 0 && <Flex component="span" align="center" gap={3}><IconListCheck size={size} stroke={1.8} />{done}/{total}</Flex>}
    {running > 0 && <Flex component="span" align="center" gap={3}><IconGitFork size={size} stroke={1.8} />{running}</Flex>}
  </Flex>;
}
