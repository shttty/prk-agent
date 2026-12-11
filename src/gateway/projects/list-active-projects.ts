import type { HostContext } from "../host/host-state.ts";
import type { ProjectSnapshot } from "./project-types.ts";
import { formatProjectSnapshot } from "./format-project-snapshot.ts";

/** Active (non-archived) projects including empty 0-session projects, sorted by display name. */
export function listActiveProjects(ctx: HostContext): readonly ProjectSnapshot[] {
  return Object.freeze([...ctx.host.projects.values()]
    .filter((record) => !record.archived)
    .sort((left, right) => left.name.localeCompare(right.name, "zh-CN"))
    .map(formatProjectSnapshot));
}
