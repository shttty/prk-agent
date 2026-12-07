import type { SubscriptionRecord } from "./subscription-types.ts";
import type { HostContext } from "../host/host-state.ts";
import { saveSubscriptions } from "./storage/save-subscriptions.ts";

export function replaceSubscriptions(ctx: HostContext, rows: readonly SubscriptionRecord[]): void {
  const subscriptions = ctx.subscriptions;
  saveSubscriptions(subscriptions.path, rows);
  subscriptions.rows = rows;
  const targets = new Set(rows.map(({ target }) => target));
  for (const target of subscriptions.observed.keys()) if (!targets.has(target)) subscriptions.observed.delete(target);
}
