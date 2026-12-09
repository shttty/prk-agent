import type { SessionGroup } from "../sidebar-types.ts";
import { MAIN_GROUP } from "../sidebar-constants.ts";

/** What a heading stands for, which picks its icon: main, the ungrouped inbox, a project, or an instance on the Gateway's own machine, another machine, or one that is gone. */
export type GroupKind = "main" | "ungrouped" | "project" | "local" | "remote" | "missing" | "unknown";

export function groupKind(group: SessionGroup, projectView: boolean): GroupKind {
  if (group.id === MAIN_GROUP) return "main";
  if (group.id === "unreadable-unknown") return "unknown";
  if (projectView) return group.id === "project:ungrouped" ? "ungrouped" : "project";
  if (!group.target) return "missing";
  return group.target.local ? "local" : "remote";
}
