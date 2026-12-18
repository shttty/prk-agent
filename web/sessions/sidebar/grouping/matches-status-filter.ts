import type { SessionRow } from "../../../workbench/store/store-types.ts";
import { statusBucket, type StatusBucket } from "./status-bucket.ts";

export type StatusFilter = StatusBucket | "unread";

export function matchesStatusFilter(row: SessionRow, filter: StatusFilter) {
  return filter === "unread" ? Boolean(row.done) : statusBucket(row) === filter;
}
