import type { SessionRow, SessionRows } from "../../../workbench/store/store-types.ts";
import type { TargetMap } from "../sidebar-types.ts";
import { labelForTarget } from "../labels/label-for-target.ts";

/** Sessions whose title, project or instance contains `query` (case-insensitive), newest first. */
export function searchHits(sessions: SessionRows, targets: TargetMap, query: string): SessionRow[] {
  const needle = query.trim().toLowerCase();
  const target = (row: SessionRow) => { const found = targets.get(row.target ?? ""); return found ? labelForTarget(found) : ""; };
  return [...sessions.values()].reverse().filter((row) => [row.label ?? "", row.projectName ?? "", target(row)].some((text) => text.toLowerCase().includes(needle)));
}
