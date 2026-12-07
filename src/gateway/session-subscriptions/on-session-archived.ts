import type { HostContext } from "../host/host-state.ts";
import { publishSubscriptionChange } from "./publish-subscription-change.ts";
import { replaceSubscriptions } from "./replace-subscriptions.ts";

export async function onSessionArchived(ctx: HostContext, sessionId: string, batch: ReadonlySet<string>): Promise<void> {
  await publishSubscriptionChange(ctx, sessionId, { event: "archived", state: "closed", unsubscribed: true }, batch);
  const rows = ctx.subscriptions.rows.filter(({ subscriber, target }) => subscriber !== sessionId && target !== sessionId);
  if (rows.length !== ctx.subscriptions.rows.length) replaceSubscriptions(ctx, rows);
}
