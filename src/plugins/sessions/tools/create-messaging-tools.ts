import { defineTool, type ToolDefinition } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import type { SessionsGateway } from "../gateway-types.ts";
import { DEFAULT_RECENT_ROWS, MAX_RECENT_CHARS, MAX_RECENT_ROWS } from "../session-list-constants.ts";
import { SESSION_MESSAGE_TOOL_METADATA } from "../message-metadata.ts";
import { response } from "./format-response.ts";

export type MessagingSchemas = ReturnType<typeof messagingSchemas>;

function messagingSchemas(gateway: Pick<SessionsGateway, "schemas" | "sessionOptions">) {
  const identity = gateway.schemas.identity;
  const fields = { sessionId: identity, sessionName: Type.Optional(Type.String()), state: Type.String(), parentSessionId: Type.Union([identity, Type.Null()]), main: Type.Optional(Type.Literal(true)), subscribed: Type.Optional(Type.Literal(true)) };
  const row = Type.Object({
    ...fields, pendingParentSessionId: Type.Optional(identity), self: Type.Optional(Type.Literal(true)),
  }, { additionalProperties: false });
  const observation = Type.Object({
    ...fields,
    phase: Type.Optional(Type.Union([Type.Literal("working"), Type.Literal("submitted"), Type.Literal("delivered")])),
    role: Type.Optional(Type.String()), result: Type.Optional(gateway.schemas.resultSchema),
    attention: Type.Object({ blocked: Type.Boolean(), asking: Type.Boolean(), stopped: Type.Boolean(), retryPending: Type.Boolean(), background: Type.Boolean() }, { additionalProperties: false }),
    kernel: Type.Optional(Type.Object({ state: Type.String(), kernelId: Type.Optional(Type.String()) }, { additionalProperties: false })),
    nextBeforeEntryId: Type.Optional(identity),
    recent: Type.Array(Type.Object({
      role: Type.Union([Type.Literal("user"), Type.Literal("assistant"), Type.Literal("toolResult")]),
      text: Type.String({ maxLength: MAX_RECENT_CHARS }), toolName: Type.Optional(Type.String()), isError: Type.Optional(Type.Boolean()),
      entryId: Type.Optional(identity), toolCallId: Type.Optional(Type.String()),
      truncated: Type.Optional(Type.Literal(true)), status: Type.Optional(Type.Literal("running")),
    }, { additionalProperties: false }), { maxItems: MAX_RECENT_ROWS }),
  }, { additionalProperties: false });
  return {
    row, observation,
    list: Type.Object({
      sessionId: Type.Optional(Type.String({ minLength: 1, maxLength: gateway.schemas.limits.identityChars })),
      limit: Type.Optional(Type.Integer({ minimum: 1, maximum: MAX_RECENT_ROWS, default: DEFAULT_RECENT_ROWS, description: "Target row count; an entry can contain several rows." })),
      beforeEntryId: Type.Optional(Type.String({ minLength: 1, maxLength: gateway.schemas.limits.identityChars, description: "Use nextBeforeEntryId to read an earlier page." })),
    }, { additionalProperties: false }),
    send: Type.Object({
      to: Type.String({ minLength: 1, maxLength: gateway.schemas.limits.identityChars }),
      message: Type.String({ minLength: 1, maxLength: gateway.sessionOptions.maxMessageChars }),
      delivery: Type.Optional(Type.Union([Type.Literal("steer"), Type.Literal("followUp"), Type.Literal("abort")], { description: "Defaults to followUp toward a strict superior (main or owner-chain ancestor); steer otherwise." })),
      replyTo: Type.Optional(Type.String({ minLength: 1, maxLength: gateway.schemas.limits.identityChars })),
      expectReply: Type.Optional(Type.Boolean({ description: `Default: ${gateway.sessionOptions.expectReplyForNewMessages} for new messages, ${gateway.sessionOptions.expectReplyForReplies} for replies` })),
    }, { additionalProperties: false }),
  };
}

export function createMessagingTools(gateway: Pick<SessionsGateway, "schemas" | "sessionOptions" | "list" | "send">): ToolDefinition[] {
  const { row, observation, list, send } = messagingSchemas(gateway);
  return [
    defineTool({
      ...SESSION_MESSAGE_TOOL_METADATA.session_list,
      label: "List sessions",
      parameters: list,
      outputSchema: Type.Union([Type.Array(row), observation]),
      async execute(_id, params) { return response(await gateway.list(params)); },
    }),
    defineTool({
      ...SESSION_MESSAGE_TOOL_METADATA.session_send,
      label: "Send peer message",
      parameters: send,
      outputSchema: Type.Object({ id: Type.String(), to: Type.String(), accepted: Type.Literal(true), pending: Type.Integer({ minimum: 0 }), delivery: Type.Union([Type.Literal("delivered"), Type.Literal("queued")]), expectReply: Type.Boolean() }, { additionalProperties: false }),
      async execute(_id, params) { return response(await gateway.send(params)); },
    }),
  ];
}
