import type { HostContext } from "../host/host-state.ts";
import type { GatewaySessionHost } from "../host/host-types.ts";
import { resolveProject } from "./resolve-project.ts";
import { rememberProject } from "./remember-project.ts";
import { WireError } from "../wire/create-error.ts";

export function assignProject(ctx: HostContext, sessionId: Parameters<GatewaySessionHost["assignProject"]>[0], project: Parameters<GatewaySessionHost["assignProject"]>[1]): ReturnType<GatewaySessionHost["assignProject"]> {
  ctx.methods.storedSession(sessionId);
  if (ctx.methods.isMainSession(sessionId)) {
    throw new WireError("INVALID_REQUEST", "A main session cannot change space.");
  }
  const membership = resolveProject(ctx, project);
  // Archiving and project assignment follow the same current-owner tree.
  const { destroyed: tree } = ctx.derivation.derivation.plan(sessionId);
  if (membership) rememberProject(ctx, membership);
  for (const node of tree) {
    const updated = ctx.host.history.assignProject(node.sessionId, membership);
    ctx.methods.publish("session_project_assigned", updated);
  }
  return ctx.methods.managedSessionSnapshot(ctx.methods.storedSession(sessionId));
}
