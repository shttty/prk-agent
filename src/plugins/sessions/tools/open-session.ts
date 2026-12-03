import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import type { SessionsGateway } from "../gateway-types.ts";
import { response } from "./format-response.ts";

export function createOpenSessionTool(gateway: SessionsGateway) {
  return defineTool({
    name: "session_open",
    label: "开会话交接",
    description: "Open a top-level session for a handoff. Follow the prk-handoff skill.",
    parameters: Type.Object({
      project: Type.Union([Type.String({ minLength: 1, maxLength: gateway.schemas.limits.labelChars }), Type.Null()], { description: "Exact existing project name, or null for unclassified. Not main." }),
      label: Type.String({ minLength: 1, maxLength: gateway.schemas.limits.labelChars, pattern: "\\S" }),
      message: Type.String({ minLength: 1, maxLength: gateway.sessionOptions.maxMessageChars, pattern: "\\S", description: "Handoff body, at most 16 KiB UTF-8" }),
    }, { additionalProperties: false }),
    outputSchema: Type.Object({ sessionId: gateway.schemas.identity, sessionName: Type.String() }, { additionalProperties: false }),
    async execute(_id, input) { return response(await gateway.open(input)); },
  });
}
