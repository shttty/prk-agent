import type { manageSubscription } from "./manage-subscription.ts";
import type { hasSessionSubscription } from "./has-session-subscription.ts";

type WithoutContext<T> = T extends (ctx: never, ...args: infer A) => infer R ? (...args: A) => R : never;

export interface SubscriptionMethods {
  manageSubscription: WithoutContext<typeof manageSubscription>;
  hasSessionSubscription: WithoutContext<typeof hasSessionSubscription>;
}
