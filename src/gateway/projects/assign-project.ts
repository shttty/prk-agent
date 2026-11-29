import type { HostContext } from "../host/host-state.ts";
import type { GatewaySessionHost } from "../host/host-types.ts";
import { resolveProject } from "./resolve-project.ts";
import { rememberProject } from "./remember-project.ts";
import { WireError } from "../wire/create-error.ts";

export function assignProject(ctx: HostContext, sessionId: Parameters<GatewaySessionHost["assignProject"]>[0], project: Parameters<GatewaySessionHost["assignProject"]>[1]): ReturnType<GatewaySessionHost["assignProject"]> {
      ctx.methods.storedSession(sessionId);
      if (project !== null && ctx.control.value.rootSessionId === sessionId) {
        throw new WireError("INVALID_REQUEST", "Set a different root session before moving the current root into a project.");
      }
      const membership = resolveProject(ctx, project);
      if (membership) rememberProject(ctx, membership);
      const updated = ctx.host.history.assignProject(sessionId, membership);
      ctx.methods.publish("session_project_assigned", updated);
      return ctx.methods.managedSessionSnapshot(ctx.methods.storedSession(sessionId));
    }
