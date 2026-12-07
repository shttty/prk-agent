import type { HostContext } from "../host/host-state.ts";
import { isCurrentSubscription } from "./is-current-subscription.ts";
import { replaceSubscriptions } from "./replace-subscriptions.ts";

export function onOwnerChanged(ctx: HostContext): void {
  // A transfer can also remove the previous owner's control of descendants.
  const rows = ctx.subscriptions.rows.filter((row) => isCurrentSubscription(ctx, row));
  if (rows.length !== ctx.subscriptions.rows.length) replaceSubscriptions(ctx, rows);
}
