import type { StoredProjectRecord } from "../../sessions/memory/projects/project-record-types.ts";
import type { ProjectSnapshot } from "./project-types.ts";

/** Project a stored project registry record to its immutable public workbench snapshot shape. */
export function formatProjectSnapshot(record: StoredProjectRecord): ProjectSnapshot {
  return Object.freeze({
    id: record.id,
    name: record.name,
    ...(record.created ? { created: record.created } : {}),
    ...(record.defaultTarget ? { defaultTarget: record.defaultTarget } : {}),
    ...(record.defaultTarget && record.defaultCwd ? { defaultCwd: record.defaultCwd } : {}),
  });
}
