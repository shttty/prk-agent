import type { HostContext } from "../host-types.ts";
import { hasManagedBackgroundWork } from "./has-managed-background-work.ts";
import { setState } from "./set-host-state.ts";

export function reconcileBackground(ctx: HostContext): void {
  if (ctx.active || ctx.closing || ctx.closed || ctx.reloading) return;
  if (hasManagedBackgroundWork(ctx.options)) setState(ctx, "background");
  else if (ctx.state === "background") {
    // Pi sets isStreaming before async before_agent_start hooks. Wait for agent_start (or a failed preflight) instead of publishing a false idle edge.
    if (ctx.session.isStreaming) void ctx.session.waitForIdle().then(() => reconcileBackground(ctx));
    else setState(ctx, "idle");
  }
}
