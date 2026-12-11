import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { ArrayOptions } from "typebox/type";
import type { SessionsGateway } from "../gateway-types.ts";
import { subscriptionEventsSchema } from "../subscription-schema.ts";
import { response } from "./format-response.ts";

export function createSubscribeSessionTool(gateway: SessionsGateway) {
  const identity = gateway.schemas.identity;
  const strict = { additionalProperties: false };
  const attention = Type.Object({
    blocked: Type.Optional(Type.Literal(true)), asking: Type.Optional(Type.Literal(true)), stopped: Type.Optional(Type.Literal(true)),
    retryPending: Type.Optional(Type.Literal(true)), background: Type.Optional(Type.Literal(true)),
  }, strict);
  const entry = { target: identity, sessionName: Type.String(), events: subscriptionEventsSchema, attention };
  // Strict model schemas cannot express uniqueItems; enforce it before subscribing.
  const { minItems, maxItems } = ArrayOptions(subscriptionEventsSchema);
  const eventInput = Type.Array(subscriptionEventsSchema.items, { minItems, maxItems });
  return defineTool({
    name: "session_subscribe",
    label: "订阅会话状态",
    description: "Subscribe to status changes of a session you control, unsubscribe, or list your subscriptions. Omit events to follow all supported changes. Background work does not count as idle. Notifications are follow-ups; a user message sent directly to the target clears its watchers.",
    parameters: Type.Union([
      Type.Object({ action: Type.Literal("subscribe"), sessionId: identity, events: Type.Optional(eventInput) }, strict),
      Type.Object({ action: Type.Literal("unsubscribe"), sessionId: identity }, strict),
      Type.Object({ action: Type.Literal("list") }, strict),
    ]),
    outputSchema: Type.Union([
      Type.Object({ subscribed: Type.Literal(true), ...entry, currentState: Type.String() }, strict),
      Type.Object({ unsubscribed: Type.Literal(true), target: identity, existed: Type.Boolean() }, strict),
      Type.Object({ subscriptions: Type.Array(Type.Object({ ...entry, state: Type.String(), createdAt: Type.Integer({ minimum: 0 }) }, strict)) }, strict),
    ]),
    async execute(_id, input) {
      if (input.action === "subscribe" && input.events && new Set(input.events).size !== input.events.length) {
        throw new Error("Subscription events must be unique");
      }
      return response(gateway.subscribe(input));
    },
  });
}
