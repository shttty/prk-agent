import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import type { SessionsGateway } from "../gateway-types.ts";
import { response } from "./format-response.ts";

export function createOpenSessionTool(gateway: SessionsGateway) {
  return defineTool({
    name: "session_open",
    label: "Open handoff session",
    description: "Open an independent top-level session for a handoff when no existing session fits; prefer session_send to an existing session.",
    parameters: Type.Object({
      project: Type.Union([Type.String({ minLength: 1, maxLength: gateway.schemas.limits.labelChars }), Type.Null()], { description: "Exact existing project name, or null for unclassified. Not main." }),
      label: Type.String({ minLength: 1, maxLength: gateway.schemas.limits.labelChars }),
      message: Type.String({ minLength: 1, maxLength: gateway.sessionOptions.maxMessageChars, description: "Handoff body (at most 16 KiB UTF-8): goal, settled decisions, current state with test results, remaining work and action boundary; cite existing paths or commits and redact secret values." }),
      subscribe: Type.Optional(Type.Boolean({ description: "Follow target status before sending. Defaults to false outside main; main uses main.defaultSubscribe." })),
    }, { additionalProperties: false }),
    outputSchema: Type.Object({ sessionId: gateway.schemas.identity, sessionName: Type.Optional(Type.String()), subscribed: Type.Optional(Type.Literal(true)) }, { additionalProperties: false }),
    async execute(_id, input) { return response(await gateway.open(input)); },
  });
}
