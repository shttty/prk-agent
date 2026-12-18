import type { SessionRow } from "../../../workbench/store/store-types.ts";
import { MAX_TREE_DEPTH } from "../sidebar-constants.ts";
import type { SessionGroup, SidebarItem } from "../sidebar-types.ts";
import { matchesStatusFilter, type StatusFilter } from "./matches-status-filter.ts";

export type FilteredSidebarTree = {
  groups: SessionGroup[];
  childrenOf: ReadonlyMap<string, SessionRow[]>;
};

/** Keep only sessions matching `filter` plus the same-group ancestor path to any matching descendant, dropping empty groups. */
export function filterSidebarTree(
  groups: readonly SessionGroup[],
  childrenOf: ReadonlyMap<string, SessionRow[]>,
  filter: StatusFilter,
): FilteredSidebarTree {
  const memo = new Map<string, boolean>();
  const visiting = new Set<string>();

  const keepItem = (item: SidebarItem, depth: number): boolean => {
    if (item.state === "unreadable") return false;
    const cached = memo.get(item.sessionId);
    if (cached !== undefined) return cached;
    if (visiting.has(item.sessionId)) return false;
    visiting.add(item.sessionId);
    let keep = matchesStatusFilter(item, filter);
    if (depth < MAX_TREE_DEPTH) {
      for (const child of childrenOf.get(item.sessionId) ?? []) {
        if (keepItem(child, depth + 1)) keep = true;
      }
    }
    visiting.delete(item.sessionId);
    memo.set(item.sessionId, keep);
    return keep;
  };

  const nextGroups: SessionGroup[] = [];
  for (const group of groups) {
    const sessions = group.sessions.filter((item) => keepItem(item, 0));
    if (sessions.length > 0) nextGroups.push({ ...group, sessions });
  }

  const nextChildren = new Map<string, SessionRow[]>();
  for (const [parentId, children] of childrenOf) {
    if (!memo.get(parentId)) continue;
    const kept = children.filter((child) => memo.get(child.sessionId));
    if (kept.length > 0) nextChildren.set(parentId, kept);
  }

  return { groups: nextGroups, childrenOf: nextChildren };
}
