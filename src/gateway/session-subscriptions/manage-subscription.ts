import type { HostContext } from "../host/host-state.ts";
import type { ManagedSessionSnapshot } from "../../sessions/collection/collection-types.ts";
import { SUBSCRIPTION_EVENTS, type SubscriptionRequest } from "../../plugins/sessions/subscription-schema.ts";
import { replaceSubscriptions } from "./replace-subscriptions.ts";

export function manageSubscription(ctx: HostContext, subscriber: string, request: SubscriptionRequest) {
  const rows = ctx.subscriptions.rows;
  if (request.action === "list") {
    return { subscriptions: rows.filter((row) => row.subscriber === subscriber).map(({ target, events, createdAt }) => {
      const { sessionName, state, attention } = describe(ctx.methods.managedSessionSnapshot(ctx.methods.stored(target), undefined, "routing"));
      return { target, sessionName, events, state, attention, createdAt };
    }) };
  }
  const target = request.sessionId;
  const existing = rows.find((row) => row.subscriber === subscriber && row.target === target);
  if (request.action === "unsubscribe") {
    if (existing) replaceSubscriptions(ctx, rows.filter((row) => row !== existing));
    return { unsubscribed: true as const, target, existed: existing !== undefined };
  }
  if (target === subscriber) throw new Error("Cannot subscribe to your own session.");
  if (ctx.subscriptions.archiving.has(target)) throw new Error("Cannot subscribe to a session being archived.");
  if (!ctx.methods.canControlSession(subscriber, target)) throw new Error("Subscription requires control authority: main or an owner-chain ancestor.");
  const { sessionName, state, attention } = describe(ctx.methods.managedSessionSnapshot(ctx.methods.storedSession(target), undefined, "routing"));
  const events = request.events ?? SUBSCRIPTION_EVENTS;
  if (!existing || events.length !== existing.events.length || events.some((event, index) => event !== existing.events[index])) {
    replaceSubscriptions(ctx, [...rows.filter((row) => row !== existing), { subscriber, target, events, createdAt: existing?.createdAt ?? Date.now() }]);
  }
  if (!ctx.subscriptions.observed.has(target)) {
    ctx.subscriptions.observed.set(target, { state, blocked: attention.blocked === true, stopped: attention.stopped === true });
  }
  return { subscribed: true as const, target, sessionName, events, currentState: state, attention };
}

function describe({ label, state, blocked, asking, stopped, retryPending, background }: ManagedSessionSnapshot) {
  return { sessionName: label, state, attention: {
    ...(blocked ? { blocked } : {}), ...(asking ? { asking } : {}), ...(stopped ? { stopped } : {}),
    ...(retryPending ? { retryPending } : {}), ...(background ? { background } : {}),
  } };
}
