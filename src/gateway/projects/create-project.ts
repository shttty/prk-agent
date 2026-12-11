import type { HostContext } from "../host/host-state.ts";
import type { CreateProjectRequest, ProjectSnapshot } from "./project-types.ts";
import { resolveProject } from "./resolve-project.ts";
import { validateProjectDefaults } from "./validate-project-defaults.ts";
import { formatProjectSnapshot } from "./format-project-snapshot.ts";
import { publishProjectEvent } from "./publish-project-event.ts";

/** Create a standalone active project record with optional default target and working directory. */
export function createProject(ctx: HostContext, request: CreateProjectRequest): ProjectSnapshot {
  const project = resolveProject(ctx, { name: request.name })!;
  const defaults = validateProjectDefaults(ctx, request);
  const record = ctx.host.memoryStore.registerProject(project.id, project.name, new Date().toISOString(), {
    archived: false,
    ...(defaults.defaultTarget ? { defaultTarget: defaults.defaultTarget } : {}),
    ...(defaults.defaultCwd ? { defaultCwd: defaults.defaultCwd } : {}),
  });
  ctx.host.projects.set(record.id, record);
  const snapshot = formatProjectSnapshot(record);
  publishProjectEvent(ctx, { type: "project_changed", project: snapshot });
  return snapshot;
}
