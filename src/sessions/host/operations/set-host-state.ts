import type { HostContext, HostState } from "../host-types.ts";
import type { OperationSettlement } from "./operation-types.ts";
import { emit } from "../subscriptions/publish-event.ts";
import { snapshotOperation } from "../snapshots/format-operation.ts";
import { hasManagedBackgroundWork } from "./has-managed-background-work.ts";

export function setState(ctx: HostContext, next: HostState, settlement?: OperationSettlement): void {
  const previous = ctx.state;
  if (ctx.closing && next !== "closed") return;
  const notificationOnly = previous === "background" ? ctx.backgroundNotificationOnly : settlement?.notificationOnly;
  // A child watching its owner's idle edge also puts that owner in background while handling the notice.
  if (next === "background") {
    const { kernel, terminals, activeChildren } = ctx.options;
    ctx.backgroundNotificationOnly = activeChildren?.notificationOnly === true && !hasManagedBackgroundWork({ kernel, terminals })
      && (previous === "background" ? notificationOnly : !settlement || notificationOnly);
  } else ctx.backgroundNotificationOnly = undefined;
  if (previous === next) return;
  const idleSettlement = previous === "background" ? ctx.backgroundSettlement : settlement;
  const completed = next === "idle" && idleSettlement?.completion.status === "completed";
  ctx.backgroundSettlement = next === "background" ? settlement : undefined;
  ctx.state = next;
  const compacting = ctx.active?.kind === "compact" || ctx.session.isCompacting;
  emit(ctx, "state_changed", { details: { state: next, operation: snapshotOperation(ctx) ?? null, compacting, ...(completed ? { completed: true } : {}) } });
  if (next === "idle" && (previous === "running" || previous === "cancel_requested" || previous === "background")) {
    ctx.options.onSessionIdle?.(previous === "background" ? "background" : "running", notificationOnly ? "notification" : idleSettlement);
  }
}
