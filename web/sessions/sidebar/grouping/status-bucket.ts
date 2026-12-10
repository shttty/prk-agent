import { rowState } from "../labels/row-state.ts";
import type { SidebarItem } from "../sidebar-types.ts";

export type StatusBucket = "blocked" | "stopped" | "running";

/** Which of the three triage/fold buckets a session falls into: waiting, stopped on an error, or running (including background work). */
export function statusBucket(item: SidebarItem): StatusBucket | null {
  if (item.state === "unreadable") return null;
  const state = rowState(item);
  if (state.key === "blocked") return "blocked";
  if (state.key === "stopped") return "stopped";
  if (state.tone === "run" || state.key === "background") return "running";
  return null;
}
