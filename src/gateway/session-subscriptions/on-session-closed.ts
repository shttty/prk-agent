import type { SessionState } from "../../sessions/collection/collection-types.ts";
import type { HostContext } from "../host/host-state.ts";
import { publishSubscriptionChange } from "./publish-subscription-change.ts";

export function onSessionClosed(ctx: HostContext, sessionId: string, previousState: SessionState): void {
  const observed = ctx.subscriptions.observed.get(sessionId);
  if (!observed || previousState === "closed" || ctx.subscriptions.archiving.has(sessionId)) return;
  Object.assign(observed, { state: "closed", blocked: false, stopped: false });
  void publishSubscriptionChange(ctx, sessionId, { event: "closed", previousState, state: "closed" });
}
