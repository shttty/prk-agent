import type { HostContext } from "../host/host-state.ts";
import type { StoredSession } from "../../sessions/history/history-types.ts";
import { WireError } from "../wire/create-error.ts";
import { resolveProject } from "./resolve-project.ts";
import { formatProjectSnapshot } from "./format-project-snapshot.ts";
import { publishProjectEvent } from "./publish-project-event.ts";

export function renameProject(ctx: HostContext, projectId: string, name: string): { readonly ok: true } {
  const existing = ctx.host.projects.get(projectId);
  const members = [...ctx.host.history.listAll(), ...ctx.host.history.listArchived()].filter((entry) => entry.projectId === projectId);
  if (!members.length && (!existing || existing.archived)) throw new WireError("NOT_FOUND", "Project not found.");
  const project = resolveProject(ctx, { id: projectId, name })!;
  const updated = ctx.host.memoryStore.renameProject(projectId, project.name);
  ctx.host.projects.set(projectId, updated);
  const archived = new Map<string, StoredSession>();
  try {
    for (const entry of members) {
      if (entry.projectName === project.name) continue;
      ctx.host.history.writeProject(entry.manager, project);
      if (entry.archived) archived.set(entry.archived.group, entry);
      else ctx.methods.publish("session_project_renamed", entry);
    }
  } finally {
    if (archived.size) for (const archiveGroup of ctx.methods.archiveGroups([])) {
      const entry = archived.get(archiveGroup.group);
      if (entry) ctx.methods.publish("archive_group_updated", entry, { archiveGroup });
    }
  }
  if (!updated.archived) publishProjectEvent(ctx, { type: "project_changed", project: formatProjectSnapshot(updated) });
  return { ok: true };
}
