import type { HostContext } from "../host/host-state.ts";
import { readDerivedSession } from "../../sessions/derivation/read-derived-session.ts";
import { deliverStateNotification } from "./deliver-state-notification.ts";
import type { SubscriptionChange } from "./subscription-types.ts";

export async function publishSubscriptionChange(ctx: HostContext, targetId: string, change: SubscriptionChange, excluded?: ReadonlySet<string>): Promise<void> {
  const rows = ctx.subscriptions.rows.filter(({ target, events }) => target === targetId && events.includes(change.event));
  if (rows.length === 0) return;
  let failureOwner: string | null | undefined;
  if (change.event === "stopped" || change.event === "kernel_exited") {
    const entry = ctx.host.history.get(targetId);
    try {
      const derived = entry && readDerivedSession(entry.manager, ctx.derivation.derivationSchemas);
      if (derived && !(derived.lifecycle === "temporary" && derived.phase === "delivered")) failureOwner = derived.owner;
    } catch (error) {
      console.error(`[${new Date().toISOString()}] Gateway could not route session ${targetId} failure by ownership: ${String(error)}`);
      return;
    }
  }
  await Promise.all(rows.map(({ subscriber }) => {
    if (subscriber !== failureOwner && !excluded?.has(subscriber) && !ctx.subscriptions.archiving.has(subscriber)) {
      return deliverStateNotification(ctx, targetId, subscriber, change);
    }
  }));
}
