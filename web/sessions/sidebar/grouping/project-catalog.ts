import { activeLanguage } from "../../../i18n/language-preference.ts";
import type { ProjectSnapshot } from "../../../../src/gateway/wire/web-types.ts";

/** Active projects merged with any project id/name seen on rows, sorted by display name. */
export function projectCatalog(
  activeProjects: readonly ProjectSnapshot[],
  rows: readonly { projectId?: string; projectName?: string }[] = [],
): ProjectSnapshot[] {
  const projects = new Map<string, ProjectSnapshot>();
  for (const project of activeProjects) projects.set(project.id, project);
  for (const sessionRow of rows) {
    const id = sessionRow.projectId?.trim();
    const name = sessionRow.projectName?.trim();
    if (id && name && !projects.has(id)) projects.set(id, { id, name });
  }
  return [...projects.values()].sort((a, b) => a.name.localeCompare(b.name, activeLanguage));
}
