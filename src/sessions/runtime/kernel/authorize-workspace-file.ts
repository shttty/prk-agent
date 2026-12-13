import type { WorkspaceFileName } from "../../../codemode/kernel-protocol/workspace-file.ts";
import { capabilityEnabled } from "../capabilities/is-capability-enabled.ts";
import { localEnabled } from "../configuration/read-native-tools.ts";
import type { RuntimeContext } from "../runtime-state.ts";

export function authorizedWorkspaceFile(ctx: RuntimeContext, name: WorkspaceFileName) {
  if (localEnabled(ctx) || !capabilityEnabled(ctx, `tool:${name}`)) return undefined;
  return ctx.python.workspaceFile(name);
}
