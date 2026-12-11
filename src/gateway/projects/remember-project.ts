import type { HostContext } from "../host/host-state.ts";
import type { StoredProjectRecord } from "../../sessions/memory/projects/project-record-types.ts";
import type { ProjectAssignment } from "./project-types.ts";
import { formatProjectSnapshot } from "./format-project-snapshot.ts";
import { publishProjectEvent } from "./publish-project-event.ts";

export interface RememberProjectOptions {
  readonly created?: string;
  readonly archived?: boolean;
  readonly publish?: boolean;
}

export function rememberProject(ctx: HostContext, project: ProjectAssignment, options?: RememberProjectOptions): StoredProjectRecord {
  const existing = ctx.host.projects.get(project.id);
  const shouldPublish = options?.publish !== false;
  if (existing) {
    if (existing.archived && options?.archived !== true) {
      const reactivated = ctx.host.memoryStore.updateProject(project.id, { archived: false });
      ctx.host.projects.set(project.id, reactivated);
      if (shouldPublish) publishProjectEvent(ctx, { type: "project_changed", project: formatProjectSnapshot(reactivated) });
      return reactivated;
    }
    return existing;
  }
  const record = ctx.host.memoryStore.registerProject(project.id, project.name, options?.created ?? new Date().toISOString(), {
    archived: options?.archived === true,
  });
  ctx.host.projects.set(record.id, record);
  if (!record.archived && shouldPublish) {
    publishProjectEvent(ctx, { type: "project_changed", project: formatProjectSnapshot(record) });
  }
  return record;
}
