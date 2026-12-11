import type { SessionRows } from "../../../workbench/store/store-types.ts";
import type { SidebarItem } from "../sidebar-types.ts";
import { MAIN_GROUP } from "../sidebar-constants.ts";
import { belongsToMainGroup } from "./belongs-to-main-group.ts";
import { itemIdentity } from "./item-identity.ts";
import { sessionProjectGroup } from "./session-project-group.ts";

/** Sidebar grouping follows the selected instance or project view. */
export function viewGroupKey(sessionRow: SidebarItem | undefined, projectView: boolean, sessions?: SessionRows): string {
  if (sessionRow?.main || (sessions && belongsToMainGroup(sessionRow, sessions))) return MAIN_GROUP;
  if (projectView) return sessionProjectGroup(sessionRow);
  return `target:${sessionRow?.target.trim() || (sessionRow ? itemIdentity(sessionRow) : "")}`;
}
