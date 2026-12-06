import type { TodoData, TodoStatus } from "./todo-types.ts";
import { BAR_ORDER } from "./todo-constants.ts";
/** One bar segment per task, grouped by status. */
export function barStatuses(data: TodoData): TodoStatus[] {
  const counts: Record<TodoStatus, number> = { completed: 0, cancelled: 0, in_progress: 0, blocked: 0, pending: 0 };
  for (const phase of data.phases) for (const task of phase.tasks) counts[task.status] += 1;
  return BAR_ORDER.flatMap((status) => Array.from({ length: counts[status] }, () => status));
}
