import type { HostContext } from "../host/host-state.ts";
import type { SubscriptionRecord } from "./subscription-types.ts";

export function isCurrentSubscription(ctx: HostContext, { subscriber, target }: SubscriptionRecord): boolean {
  if (subscriber === target) return false;
  try { return ctx.methods.canControlSession(subscriber, target); }
  catch { return false; } // A missing, archived, or unreadable endpoint cannot authorize a subscription.
}
