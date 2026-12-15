import { t } from "../../../i18n/assemble-i18n.ts";
import type { StatusTone } from "../../../design-system/status-dot/StatusDot.tsx";
import type { SidebarItem } from "../sidebar-types.ts";
import { statusBucket, type StatusBucket } from "./status-bucket.ts";

export type FoldCount = { key: StatusBucket; label: string; tone: StatusTone; count: number };

/** Count sessions across waiting, stopped on an error and running (including background work); zero buckets drop unless `includeZero` is set. */
export function foldCounts(items: Iterable<SidebarItem>, includeZero = false): FoldCount[] {
  const counts: FoldCount[] = [
    { key: "blocked", label: t("sidebar.foldCounts.blocked"), tone: "warn", count: 0 },
    { key: "stopped", label: t("sidebar.foldCounts.stopped"), tone: "error", count: 0 },
    { key: "running", label: t("sidebar.foldCounts.running"), tone: "run", count: 0 },
  ];
  for (const item of items) {
    const bucket = statusBucket(item);
    const slot = bucket === "blocked" ? counts[0] : bucket === "stopped" ? counts[1] : bucket === "running" ? counts[2] : undefined;
    if (slot) slot.count += 1;
  }
  return includeZero ? counts : counts.filter((entry) => entry.count > 0);
}
