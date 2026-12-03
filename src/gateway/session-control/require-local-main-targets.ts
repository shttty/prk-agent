import type { ExecutionTarget } from "../../config/execution-target/target-types.ts";
import type { HostContext } from "../host/host-state.ts";
import { WireError } from "../wire/create-error.ts";

export function requireLocalMainTargets(ctx: HostContext, targets: readonly ExecutionTarget[]): void {
  if (!ctx.control.main.size) return;
  for (const entry of ctx.host.history.list()) {
    if (ctx.control.main.has(entry.sessionId) && targets.some(({ id, local }) => id === entry.target && local !== true)) {
      throw new WireError("INVALID_REQUEST", `Main session ${entry.sessionId} requires a local target; ${entry.target} cannot be remote.`);
    }
  }
}
