import type { HostContext } from "../host/host-state.ts";
import type { ProjectDefaults } from "./project-types.ts";
import { WireError } from "../wire/create-error.ts";
import { validSessionCwd } from "../instances/validate-session-cwd.ts";
import { isAbsoluteCwd } from "../../config/execution-target/is-absolute-cwd.ts";
import { ABSOLUTE_CWD_MESSAGE } from "../instances/cwd-constants.ts";

/** Validate and normalize project default instance/directory settings against configured targets. */
export function validateProjectDefaults(ctx: HostContext, defaults: ProjectDefaults): { defaultTarget: string | null; defaultCwd: string | null } {
  const rawTarget = defaults.defaultTarget;
  const defaultTarget = rawTarget === undefined || rawTarget === null ? null : rawTarget.trim();
  if (defaultTarget !== null) {
    if (!defaultTarget) throw new WireError("INVALID_REQUEST", "Default instance must be a configured target id or null.");
    if (!ctx.instances.targets.some((target) => target.id === defaultTarget)) {
      throw new WireError("INVALID_REQUEST", "Default instance is not configured.");
    }
  }
  const rawCwd = defaults.defaultCwd;
  const defaultCwd = rawCwd === undefined || rawCwd === null ? null : rawCwd.trim();
  if (defaultCwd !== null) {
    if (defaultTarget === null) throw new WireError("INVALID_REQUEST", "Setting a default directory requires a default instance.");
    if (!validSessionCwd(defaultCwd, ctx.host.config.limits) || !isAbsoluteCwd(defaultCwd)) {
      throw new WireError("INVALID_REQUEST", ABSOLUTE_CWD_MESSAGE);
    }
  }
  return { defaultTarget, defaultCwd };
}
