import { defineTool } from "@earendil-works/pi-coding-agent";
import type { ImageContent, TextContent } from "@earendil-works/pi-ai";
import { Type } from "typebox";
import { MODEL_IMAGE_LIMIT } from "../../../gateway/tool-content/page-model-content.ts";
import type { SessionsGateway } from "../gateway-types.ts";

export type ReadToolSchemas = ReturnType<typeof readToolSchemas>;

function readToolSchemas(gateway: Pick<SessionsGateway, "schemas">) {
  const part = Type.Union([Type.Literal("both"), Type.Literal("args"), Type.Literal("result")]);
  const byteCount = Type.Optional(Type.Integer({ minimum: 0, description: "UTF-8 bytes in this section's formatted text, before paging." }));
  return {
    parameters: Type.Object({
      sessionId: gateway.schemas.identity,
      toolCallId: Type.String({ minLength: 1 }),
      part: Type.Optional(part),
      offset: Type.Optional(Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER, description: "Use nextOffset to continue the same part (Unicode code points)." })),
    }, { additionalProperties: false }),
    outputSchema: Type.Object({
      sessionId: gateway.schemas.identity,
      toolCallId: Type.String(),
      toolName: Type.Optional(Type.String()),
      status: Type.Union([Type.Literal("running"), Type.Literal("completed"), Type.Literal("error")]),
      isError: Type.Optional(Type.Boolean()),
      hasArgumentsError: Type.Optional(Type.Literal(true)),
      part,
      text: Type.String(),
      nextOffset: Type.Optional(Type.Integer({ minimum: 1 })),
      totalChars: Type.Integer({ minimum: 0 }),
      argsBytes: byteCount,
      resultBytes: byteCount,
      images: Type.Optional(Type.Array(Type.Object({ type: Type.Literal("image"), mimeType: Type.String(), data: Type.String() }, { additionalProperties: false }), {
        maxItems: MODEL_IMAGE_LIMIT, description: "In Python, show each image with display({image['mimeType']: image['data']}, raw=True).",
      })),
      imagesOmitted: Type.Optional(Type.Integer({ minimum: 1 })),
    }, { additionalProperties: false }),
  };
}

export function createReadTool(gateway: Pick<SessionsGateway, "schemas" | "readTool">) {
  return defineTool({
    name: "session_read_tool",
    label: "Read tool call",
    description: "Read a controlled session's tool arguments and result (including live partial output) without waking the session. Get toolCallId from session_list or a status notification.",
    annotations: { readOnlyHint: true },
    ...readToolSchemas(gateway),
    async execute(_id, params) {
      const observation = gateway.readTool(params);
      const { sessionId, toolCallId, toolName, status, part, text, nextOffset, images, imagesOmitted } = observation;
      const content: (TextContent | ImageContent)[] = [{ type: "text", text: `[${toolName ?? toolCallId}: ${status}]` }];
      if (text) content.push({ type: "text", text });
      if (images) content.push(...images);
      if (imagesOmitted) content.push({ type: "text", text: `[${imagesOmitted} image(s) omitted: session_read_tool image limit.]` });
      if (nextOffset !== undefined) content.push({ type: "text", text: `[Next page: session_read_tool ${JSON.stringify({ sessionId, toolCallId, part, offset: nextOffset })}]` });
      return { content, details: undefined, structuredContent: observation };
    },
  });
}
