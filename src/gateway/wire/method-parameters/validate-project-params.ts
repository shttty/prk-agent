import type { LimitsOptions } from "../../../config/limits/limits-options.ts";
import { WireError } from "../create-error.ts";
import { keys } from "../fields/has-only-fields.ts";
import { label } from "../fields/is-label.ts";
import { routingIdentifier } from "../fields/is-routing-identifier.ts";
import { validAbsolutePath } from "../instance-parameters/is-absolute-target-path.ts";
import { validProjectSelection } from "../validate-project-selection.ts";
import { invalid } from "./reject-invalid-request.ts";

export function validateProjectParams({ method }: { method: string }, p: Record<string, unknown>, limits: LimitsOptions): boolean {
  if (method === "createProject") {
    if (!keys(p, ["name", "defaultTarget", "defaultCwd"])) return invalid();
    if (!label(p.name, limits)) throw new WireError("INVALID_REQUEST", "Project name must be non-empty and valid.");
    validateDefaults(p, limits);
  } else if (method === "updateProjectDefaults") {
    if (!keys(p, ["projectId", "defaultTarget", "defaultCwd"]) || !routingIdentifier(p.projectId, limits)) return invalid();
    validateDefaults(p, limits);
  } else if (method === "assignProject") {
    if (!keys(p, ["sessionId", "project"]) || !routingIdentifier(p.sessionId, limits)
      || (p.project !== null && !validProjectSelection(p.project, limits, false))) return invalid();
  } else if (method === "renameProject") {
    if (!keys(p, ["projectId", "name"]) || !routingIdentifier(p.projectId, limits)) return invalid();
    if (!label(p.name, limits)) throw new WireError("INVALID_REQUEST", "Project name must be non-empty and valid.");
  } else if (method === "archiveProjectPreview" || method === "archiveProject") {
    const preview = method === "archiveProjectPreview";
    if (!keys(p, preview ? ["projectId"] : ["projectId", "confirm"]) || !routingIdentifier(p.projectId, limits)
      || (!preview && p.confirm !== true)) return invalid();
  } else return false;
  return true;
}

function validateDefaults(p: Record<string, unknown>, limits: LimitsOptions): void {
  const target = p.defaultTarget;
  if (target !== undefined && target !== null && !routingIdentifier(target, limits)) invalid();
  const cwd = p.defaultCwd;
  if (cwd !== undefined && cwd !== null) {
    if (typeof target !== "string") throw new WireError("INVALID_REQUEST", "Setting a default directory requires a default instance.");
    if (!validAbsolutePath(cwd, limits)) invalid();
  }
}
