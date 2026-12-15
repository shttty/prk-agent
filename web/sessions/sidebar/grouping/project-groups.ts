import { t } from "../../../i18n/assemble-i18n.ts";
import type { ProjectSnapshot } from "../../../../src/gateway/wire/web-types.ts";
import type { Groupable, SessionGroup } from "../sidebar-types.ts";
import { sessionProjectGroup } from "./session-project-group.ts";

export function projectGroups<Item extends Groupable>(items: readonly Item[], projects?: readonly ProjectSnapshot[]): SessionGroup<Item>[] {
  const groups = new Map<string, SessionGroup<Item>>();
  if (projects) {
    for (const project of projects) {
      groups.set(project.id, {
        id: project.id,
        name: project.name,
        ...(project.created ? { created: project.created } : {}),
        sessions: [],
      });
    }
  }
  for (const sessionRow of items) {
    const id = sessionProjectGroup(sessionRow);
    const group = groups.get(id) ?? { id, name: sessionRow.projectName?.trim() || t("sidebar.projectGroups.ungrouped"), sessions: [] };
    if (sessionRow.projectCreated && !group.created) group.created = sessionRow.projectCreated;
    group.sessions.push(sessionRow);
    groups.set(id, group);
  }
  return [...groups.values()];
}
