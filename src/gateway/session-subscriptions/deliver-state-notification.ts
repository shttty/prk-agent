import { randomUUID } from "node:crypto";
import type { HostContext } from "../host/host-state.ts";
import type { SubscriptionChange } from "./subscription-types.ts";
import { readLastReply } from "../../sessions/derivation/lifecycle/read-last-reply.ts";
import { formatStatusNotification } from "../../sessions/derivation/lifecycle/format-status-notification.ts";
import { boundNotificationText } from "./bound-notification-text.ts";
import type { StoredSession } from "../../sessions/history/history-types.ts";

export async function deliverStateNotification(ctx: HostContext, targetId: string, subscriberId: string, change: SubscriptionChange): Promise<void> {
  const at = new Date().toISOString();
  try {
    if (ctx.lifecycle.closing) throw new Error("Gateway is shutting down.");
    const target = ctx.methods.stored(targetId);
    const status = { sessionId: targetId, sessionName: target.label, event: change.event, state: change.state, at,
      ...(change.event === "blocked" && { asking: change.asking }), ...(change.event === "archived" && { unsubscribed: true }) };
    const detail = ctx.methods.canControlSession(subscriberId, targetId)
      ? { ...status, ...controlledDetails(ctx, target, change) } : status;
    await ctx.methods.sessionHost(subscriberId).receivePeer({
      label: target.label, sender: targetId, messageId: randomUUID(), replyTo: "", expectReply: false,
      body: formatStatusNotification(detail), statusNotice: true,
    }, "followUp");
  } catch (error) {
    console.error(`[${at}] Gateway session state ${change.event} (${targetId} → ${subscriberId}) could not be delivered: ${String(error)}`);
  }
}

function controlledDetails(ctx: HostContext, target: StoredSession, change: SubscriptionChange) {
  const runtime = !target.sleeping ? ctx.host.collection.get(target.sessionId) : undefined;
  const reply = readLastReply((runtime?.session.sessionManager ?? target.manager).getBranch());
  if (change.event === "kernel_exited") {
    const { kernelId, state: kernelState, reason } = change.failure;
    const text = reason instanceof Error ? reason.message : String(reason ?? "Kernel exited unexpectedly.");
    return { ...reply, kernelId, kernelState, reason: boundNotificationText(text, 500) };
  }
  if (change.event === "blocked") {
    const summary = runtime?.extensionUi.userWaitSummary();
    return { ...reply, ...(summary && { waitSummary: boundNotificationText(summary, 300) }) };
  }
  if (change.event === "stopped") {
    const failure = runtime?.host.getSnapshot(false).recentOperations?.findLast(({ status }) => status === "failed");
    return { ...reply, ...(failure?.error && { error: boundNotificationText(failure.error, 500) }) };
  }
  return { ...reply, ...change };
}
