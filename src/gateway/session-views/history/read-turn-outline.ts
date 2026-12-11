import type { TurnOutline } from "../../../../shared/turn-outline/turn-outline-types.ts";
import type { HostContext } from "../../host/host-state.ts";
import { projectTurnOutline } from "../../../sessions/history/project-turn-outline.ts";

export function turnOutline(ctx: HostContext, sessionId: string): TurnOutline {
  const entry = ctx.methods.stored(sessionId);
  const manager = ctx.host.collection.get(sessionId)?.session.sessionManager ?? entry.manager;
  return projectTurnOutline(manager);
}
