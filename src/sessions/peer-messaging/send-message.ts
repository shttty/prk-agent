import { randomUUID } from "node:crypto";
import type { PeerMessage } from "../../../shared/session-messages/message-types.ts";
import type { MessagingContext } from "./message-types.ts";
import type { SessionSendRequest } from "../../plugins/sessions/session-types.ts";

export async function send(ctx: MessagingContext, actor: string, request: SessionSendRequest, source: "session_send" | "internal") {
  const { to, message, replyTo, expectReply } = request;
  let { delivery } = request;
  const target = to.trim();
  const body = message.trim();
  const answering = replyTo?.trim() || undefined;
  if (!target) throw new Error("`to` must name a peer session id.");
  if (target === actor) throw new Error("Cannot send a message to yourself.");
  if (!body) throw new Error("Message cannot be empty.");
  if (body.length > ctx.sessionOptions.maxMessageChars) throw new Error(`Message is too long: ${body.length} chars exceeds ${ctx.sessionOptions.maxMessageChars}.`);
  if (delivery !== undefined && !["steer", "followUp", "abort"].includes(delivery)) throw new Error("delivery must be steer, followUp or abort.");
  if (answering && ctx.noReply.has(answering)) {
    throw new Error(`Message ${answering} expects no reply; nothing was delivered. Continue your own work. `
      + "Send a new message without replyTo only if you have new information or a real question.");
  }
  const question = answering ? ctx.replies.get(answering) : undefined;
  if (answering && (question === null || ctx.answeringNow.has(answering))) {
    throw new Error(`Message ${answering} already answered; send a new message to add more`);
  }
  const peers = ctx.env.list();
  if (!peers.some((peer) => peer.sessionId === target)) {
    throw new Error(`Unknown session "${target}": it does not exist, has ended or was deleted; nothing was delivered. Call session_list for reachable peers.`);
  }
  delivery ??= ctx.env.isStrictSuperior?.(target, actor) ? "followUp" : "steer";
  const controls = ctx.env.canControl?.(actor, target);
  if (delivery === "abort" && !controls) {
    throw new Error("Abort requires control authority: main or an owner-chain ancestor; nothing was delivered.");
  }
  const wantsReply = expectReply ?? (answering === undefined ? ctx.sessionOptions.expectReplyForNewMessages : ctx.sessionOptions.expectReplyForReplies);
  const invalidReply = answering && (question?.sender !== target || question.recipient !== actor);
  if (invalidReply || (source === "session_send" && !answering && !controls && !wantsReply)) {
    throw new Error("Message not sent. Sessions do not send progress updates to each other. To a session you do not control, send only a question you need answered (expectReply: true) or one reply to a message that expects one (replyTo). Deliver task results with session_result.");
  }
  const id = randomUUID();
  const sender = peers.find((peer) => peer.sessionId === actor);
  const entry: PeerMessage = {
    label: sender?.label ?? "", sender: actor,
    messageId: id, replyTo: answering ?? "", expectReply: wantsReply, body,
  };
  if (answering) ctx.answeringNow.add(answering);
  try {
    const receipt = await ctx.env.deliver(target, entry, delivery);
    if (answering && ctx.replies.has(answering)) ctx.replies.set(answering, null);
    if (wantsReply) {
      ctx.replies.set(id, { sender: actor, recipient: target });
      if (ctx.replies.size > ctx.sessionOptions.rememberedRepliesMax) ctx.replies.delete(ctx.replies.keys().next().value!);
    } else {
      ctx.noReply.add(id);
      if (ctx.noReply.size > ctx.sessionOptions.rememberedNoReplyMax) ctx.noReply.delete(ctx.noReply.values().next().value as string);
    }
    return { id, to: target, ...receipt, expectReply: wantsReply };
  } finally {
    if (answering) ctx.answeringNow.delete(answering);
  }
}
