import type { HostContext } from "../host/host-state.ts";
import type { ControlMethods } from "./control-methods.ts";
import { canControlSession } from "./can-control-session.ts";
import { saveMainSessions } from "./save-main-sessions.ts";

export function assembleSessionControl(ctx: HostContext): ControlMethods {
  return {
    canControlSession: canControlSession.bind(undefined, ctx),
    isMainSession: (sessionId) => ctx.control.main.has(sessionId),
    saveMainSessions: saveMainSessions.bind(undefined, ctx),
  };
}
