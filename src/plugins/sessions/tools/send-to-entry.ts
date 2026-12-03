import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { ENTRY_ID_MAX_CHARS, ENTRY_ID_PATTERN } from "../../../../shared/entry-bindings/entry-identity.ts";
import type { SessionsGateway } from "../gateway-types.ts";
import { ENTRY_SEND_TOOL } from "../plugin-identity.ts";
import { response } from "./format-response.ts";

export function createEntrySendTool(gateway: Pick<SessionsGateway, "entrySend">) {
  return defineTool({
    name: ENTRY_SEND_TOOL,
    label: "发送到入口",
    description: "Send one message to a registered online entry without changing its binding. The entry labels the message with this session’s name. An acceptance means the Gateway handed it to the bridge.",
    parameters: Type.Object({
      entry: Type.String({ maxLength: ENTRY_ID_MAX_CHARS, pattern: ENTRY_ID_PATTERN, description: "Entry ID, such as qq:<appId>." }),
      text: Type.String({ minLength: 1, maxLength: 4000, pattern: "\\S", description: "One message. Shorten it yourself or send a link if it exceeds 4000 characters." }),
    }, { additionalProperties: false }),
    outputSchema: Type.Object({ accepted: Type.Literal(true) }, { additionalProperties: false }),
    async execute(_id, { entry, text }) { return response(gateway.entrySend(entry, text)); },
  });
}
