import type { StatusTone } from "../../../design-system/status-dot/StatusDot.tsx";
import type { SidebarItem } from "../sidebar-types.ts";
import { rowState } from "../labels/row-state.ts";

export type FoldCount = { key: "stopped" | "blocked" | "running"; label: string; tone: StatusTone; count: number };

/** What a folded group reports beside its name: how many of its sessions stopped on an error, wait for the user or run (in that order); empty when none does. */
export function foldCounts(items: readonly SidebarItem[]): FoldCount[] {
  const counts: FoldCount[] = [
    { key: "stopped", label: "出错停下", tone: "error", count: 0 },
    { key: "blocked", label: "等待处理", tone: "warn", count: 0 },
    { key: "running", label: "执行中", tone: "run", count: 0 },
  ];
  for (const item of items) {
    if (item.state === "unreadable") continue;
    const state = rowState(item);
    const slot = state.key === "stopped" ? counts[0] : state.key === "blocked" ? counts[1] : state.tone === "run" ? counts[2] : undefined;
    if (slot) slot.count += 1;
  }
  return counts.filter((entry) => entry.count > 0);
}
