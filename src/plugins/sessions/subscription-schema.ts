import { Type } from "typebox";

export const SUBSCRIPTION_EVENTS = ["idle", "blocked", "stopped", "kernel_exited", "closed", "archived"] as const;
export const subscriptionEventsSchema = Type.Array(Type.Union(SUBSCRIPTION_EVENTS.map((event) => Type.Literal(event))), {
  minItems: 1, maxItems: SUBSCRIPTION_EVENTS.length, uniqueItems: true,
});
export type SubscriptionEvent = typeof SUBSCRIPTION_EVENTS[number];
export type SubscriptionRequest =
  | { readonly action: "subscribe"; readonly sessionId: string; readonly events?: readonly SubscriptionEvent[] }
  | { readonly action: "unsubscribe"; readonly sessionId: string }
  | { readonly action: "list" };
