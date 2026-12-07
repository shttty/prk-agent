import type { HostContext } from "../host/host-state.ts";

export function hasSessionSubscription(ctx: HostContext, subscriber: string, target: string): boolean {
  return ctx.subscriptions.rows.some((row) => row.subscriber === subscriber && row.target === target);
}
