import type { HostContext } from "../host/host-state.ts";
import type { StoredProjectRecord } from "../../sessions/memory/projects/project-record-types.ts";

/** Find an active (non-archived) project by exact trimmed display name. */
export function findActiveProjectByName(ctx: HostContext, name: string): StoredProjectRecord | undefined {
  const wanted = name.trim();
  if (!wanted) return undefined;
  for (const record of ctx.host.projects.values()) {
    if (!record.archived && record.name === wanted) return record;
  }
  return undefined;
}
