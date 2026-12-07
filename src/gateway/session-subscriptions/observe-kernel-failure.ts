import type { KernelFailure } from "../../kernel/kernel-types.ts";
import type { HostContext } from "../host/host-state.ts";
import { boundNotificationText } from "./bound-notification-text.ts";
import { publishSubscriptionChange } from "./publish-subscription-change.ts";

export function observeKernelFailure(ctx: HostContext, sessionId: string, failure: KernelFailure): void {
  const observed = ctx.subscriptions.observed.get(sessionId);
  if (!observed || ctx.subscriptions.archiving.has(sessionId)) return;
  const reason = failure.reason instanceof Error ? failure.reason.message : String(failure.reason ?? "Kernel exited unexpectedly.");
  void publishSubscriptionChange(ctx, sessionId, { event: "kernel_exited", state: observed.state, kernelId: failure.kernelId,
    kernelState: failure.state, reason: boundNotificationText(reason, 500) });
}
