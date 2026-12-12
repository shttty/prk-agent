import type { HostContext, IncomingPeer, PeerReceipt } from "../host-types.ts";
import type { PeerDelivery } from "../../../../shared/session-messages/message-types.ts";
import { flushPeerInbox } from "./flush-peer-inbox.ts";
import { requestCancel } from "../operations/request-cancel.ts";

export async function receivePeer(ctx: HostContext, message: IncomingPeer, delivery: PeerDelivery = "steer"): Promise<PeerReceipt> {
  if (ctx.closing || ctx.closed || ctx.reloading) throw new Error("Recipient host is closing, closed or reloading; message was not accepted.");
  if (ctx.active?.cancelled && ctx.active.cancelInitiatorSessionId === undefined) throw new Error("Recipient cancellation is still settling; message was not accepted.");
  if (ctx.inbox.length >= ctx.sessionOptions.inboxMaxMessages) throw new Error(`Recipient inbox message cap ${ctx.sessionOptions.inboxMaxMessages} is full; message was not accepted.`);
  if (ctx.inboxChars + message.body.length > ctx.sessionOptions.inboxMaxChars) throw new Error(`Recipient inbox character cap ${ctx.sessionOptions.inboxMaxChars} would be exceeded; message was not accepted.`);

  ctx.inbox.push({ message: { ...message, arrival: ++ctx.peerArrival }, delivery: delivery === "followUp" ? "followUp" : "steer" });
  ctx.inboxChars += message.body.length;
  if (delivery === "abort" && ctx.active) requestCancel(ctx, ctx.active, "A controlling session interrupted the previous run.", message.sender);
  else if (flushPeerInbox(ctx)) return { accepted: true, pending: ctx.inbox.length, delivery: "delivered" };
  return { accepted: true, pending: ctx.inbox.length, delivery: "queued" };
}
