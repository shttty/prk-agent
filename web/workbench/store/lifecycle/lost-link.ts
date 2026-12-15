import type { StoreContext } from "../store-context-types.ts";
import type { WorkbenchState } from "../store-types.ts";
import { hostState } from "../selection/host-state.ts";

/** The stream that is down and being reopened: the selected session's first, then the session list's. A refused session
 * stream (no instance left) reports through its own notice instead. */
export function lostLink(ctx: StoreContext): WorkbenchState["linkLost"] {
  const name = ctx.state.selectedSessionId;
  const needsSession = name !== null && !(hostState(ctx) === "closed" && ctx.state.sessions.get(name)?.state === "closed");
  if (needsSession && ctx.source && ctx.state.session.connection !== "connected") return "session";
  if (ctx.workbenchSource?.readyState !== EventSource.OPEN) return "workbench";
  return null;
}
