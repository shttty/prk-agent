import type { HostContext } from "../host/host-state.ts";
import type { ProjectDefaults, ProjectSnapshot } from "./project-types.ts";
import { WireError } from "../wire/create-error.ts";
import { validateProjectDefaults } from "./validate-project-defaults.ts";
import { formatProjectSnapshot } from "./format-project-snapshot.ts";
import { publishProjectEvent } from "./publish-project-event.ts";

/** Update or clear a project's default target and directory; affects future sessions only. */
export function updateProjectDefaults(ctx: HostContext, projectId: string, defaults: ProjectDefaults): ProjectSnapshot {
  const existing = ctx.host.projects.get(projectId);
  if (!existing || existing.archived) throw new WireError("NOT_FOUND", "Project not found.");
  const normalized = validateProjectDefaults(ctx, defaults);
  const updated = ctx.host.memoryStore.updateProject(projectId, normalized);
  ctx.host.projects.set(projectId, updated);
  const snapshot = formatProjectSnapshot(updated);
  publishProjectEvent(ctx, { type: "project_changed", project: snapshot });
  return snapshot;
}
