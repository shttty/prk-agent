import type { KernelFailure } from "../../kernel/kernel-types.ts";
import type { HostContext } from "../host/host-state.ts";
import { publishSubscriptionChange } from "./publish-subscription-change.ts";

export function observeKernelFailure(ctx: HostContext, sessionId: string, failure: KernelFailure): void {
  const observed = ctx.subscriptions.observed.get(sessionId);
  if (!observed || ctx.subscriptions.archiving.has(sessionId)) return;
  void publishSubscriptionChange(ctx, sessionId, { event: "kernel_exited", state: observed.state, failure });
}
