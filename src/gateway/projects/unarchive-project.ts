import type { HostContext } from "../host/host-state.ts";
import { WireError } from "../wire/create-error.ts";
import type { ProjectSnapshot } from "./project-types.ts";
import { formatProjectSnapshot } from "./format-project-snapshot.ts";
import { rememberProject } from "./remember-project.ts";
import { resolveProject } from "./resolve-project.ts";

export function unarchiveProject(ctx: HostContext, projectId: string): ProjectSnapshot {
  const project = ctx.host.projects.get(projectId);
  if (!project?.archived) throw new WireError("NOT_FOUND", "Archived project not found.");
  const selected = resolveProject(ctx, { id: project.id, name: project.name })!;
  return formatProjectSnapshot(rememberProject(ctx, selected));
}
