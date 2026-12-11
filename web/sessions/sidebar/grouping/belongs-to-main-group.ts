import type { SessionRows } from "../../../workbench/store/store-types.ts";
import type { SidebarItem } from "../sidebar-types.ts";

/** True for a main session or any descendant owned by a visible main session (unless assigned to a project). */
export function belongsToMainGroup(sessionRow: SidebarItem | undefined, sessions: SessionRows): boolean {
  if (!sessionRow) return false;
  if (sessionRow.main) return true;
  if (sessionRow.projectId?.trim()) return false;
  let owner = sessionRow.derivation?.owner?.trim();
  const visited = new Set<string>([sessionRow.sessionId]);
  while (owner && !visited.has(owner)) {
    visited.add(owner);
    const parent = sessions.get(owner);
    if (!parent) return false;
    if (parent.main) return true;
    if (parent.projectId?.trim()) return false;
    owner = parent.derivation?.owner?.trim();
  }
  return false;
}
