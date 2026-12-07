import type { HostContext } from "../host/host-state.ts";
import type { SubscriptionMethods } from "./subscription-methods.ts";
import { manageSubscription } from "./manage-subscription.ts";
import { hasSessionSubscription } from "./has-session-subscription.ts";

export function assembleSessionSubscriptions(ctx: HostContext): SubscriptionMethods {
  return {
    manageSubscription: manageSubscription.bind(undefined, ctx),
    hasSessionSubscription: hasSessionSubscription.bind(undefined, ctx),
  };
}
