import { randomUUID } from "node:crypto";
import type { HostContext } from "../host/host-state.ts";
import type { SubscriptionChange } from "./subscription-types.ts";
import { readLastReply } from "../../sessions/derivation/lifecycle/read-last-reply.ts";
import { formatStatusNotification } from "../../sessions/derivation/lifecycle/format-status-notification.ts";

export async function deliverStateNotification(ctx: HostContext, targetId: string, subscriberId: string, change: SubscriptionChange): Promise<void> {
  const at = new Date().toISOString();
  try {
    if (ctx.lifecycle.closing) throw new Error("Gateway is shutting down.");
    const target = ctx.methods.stored(targetId);
    const runtime = !target.sleeping ? ctx.host.collection.get(targetId) : undefined;
    const branch = (runtime?.session.sessionManager ?? target.manager).getBranch();
    const detail = { sessionId: targetId, sessionName: target.label, ...change, at, ...readLastReply(branch) };
    await ctx.methods.sessionHost(subscriberId).receivePeer({
      label: target.label, sender: targetId, messageId: randomUUID(), replyTo: "", expectReply: false,
      body: formatStatusNotification(detail),
    }, "followUp");
  } catch (error) {
    console.error(`[${at}] Gateway session state ${change.event} (${targetId} → ${subscriberId}) could not be delivered: ${String(error)}`);
  }
}
