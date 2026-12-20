import { DEFAULT_SESSION_OPTIONS, type SessionOptions } from "../../config/session/session-options.ts";
import type { AgentMessagingEnvironment, MessagingContext } from "./message-types.ts";
import type { SessionSendRequest } from "../../plugins/sessions/session-types.ts";
import { send } from "./send-message.ts";

export function createAgentMessaging(env: AgentMessagingEnvironment, sessionOptions: SessionOptions = DEFAULT_SESSION_OPTIONS) {
  const noReply = new Set<string>();
  // Retain only the endpoints of admitted questions; null marks a consumed reply.
  const replies: MessagingContext["replies"] = new Map();
  // Only live reply admissions are reserved here; failed admissions release their association.
  const answeringNow = new Set<string>();
  const ctx: MessagingContext = { env, sessionOptions, noReply, replies, answeringNow };
  return {
    list: () => env.list(),
    send: (actor: string, request: SessionSendRequest) => send(ctx, actor, request, "session_send"),
    notify: (actor: string, to: string, message: string) => send(ctx, actor, { to, message, expectReply: false }, "internal"),
  };
}
