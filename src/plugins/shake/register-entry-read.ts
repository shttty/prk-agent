import { defineTool, type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import type { ImageContent, TextContent } from "@earendil-works/pi-ai";
import { Type } from "typebox";
import { WireError } from "../../gateway/wire/create-error.ts";
import { formatEntryReadCall } from "./format-entry-read-call.ts";
import { ENTRY_READ_TOOL_NAME } from "./plugin-identity.ts";

const TEXT_PAGE = 16_000;
const IMAGE_COUNT = 8;
// Leave room for the text and JSON envelope in the default 2 MiB kernel callback window.
const IMAGE_BASE64_BYTES = 1024 * 1024;

export function registerEntryRead(pi: ExtensionAPI): void {
  pi.registerTool(defineTool({
    name: ENTRY_READ_TOOL_NAME,
    label: "Read original entry",
    description: "Read the original content of a current-branch entry by ID to expand a /shake placeholder.",
    annotations: { readOnlyHint: true },
    parameters: Type.Object({
      entry_id: Type.String({ minLength: 1, maxLength: 256 }),
      offset: Type.Optional(Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER,
        description: "Unicode code point offset; pass nextOffset to continue." })),
    }, { additionalProperties: false }),
    outputSchema: Type.Object({
      text: Type.String(),
      nextOffset: Type.Optional(Type.Integer({ minimum: 1 })),
      images: Type.Optional(Type.Array(Type.Object({
        type: Type.Literal("image"), mimeType: Type.String(), data: Type.String(),
      }, { additionalProperties: false }), { maxItems: IMAGE_COUNT,
        description: "In Python, show each image with display({image['mimeType']: image['data']}, raw=True)." })),
      imagesOmitted: Type.Optional(Type.Integer({ minimum: 1 })),
    }, { additionalProperties: false }),
    async execute(_id, { entry_id, offset = 0 }, _signal, _update, { sessionManager }) {
      const entry = sessionManager.getEntry(entry_id);
      if (!entry) throw new WireError("NOT_FOUND", `No entry ${JSON.stringify(entry_id)} in this session.`);
      if (!sessionManager.getBranch().some(({ id }) => id === entry_id)) {
        throw new WireError("NOT_FOUND", `Entry ${JSON.stringify(entry_id)} is not on the current branch.`);
      }
      const raw = entry.type === "custom_message" ? entry.content
        : entry.type === "message" && "content" in entry.message ? entry.message.content
        : JSON.stringify(entry);
      const text: string[] = [];
      const images: ImageContent[] = [];
      let imagesOmitted = 0;
      let imageBytes = 0;
      if (typeof raw === "string") text.push(raw);
      else for (const part of raw ?? []) {
        if (part.type === "text") text.push(part.text);
        else if (part.type === "thinking") text.push(part.thinking);
        else if (part.type === "toolCall") text.push(JSON.stringify(part));
        else if (offset === 0) {
          if (images.length >= IMAGE_COUNT || imageBytes + part.data.length > IMAGE_BASE64_BYTES) imagesOmitted++;
          else { images.push(part); imageBytes += part.data.length; }
        }
      }
      const page = pageText(text.join("\n"), offset);
      const content: (TextContent | ImageContent)[] = [];
      if (page.text) content.push({ type: "text", text: page.text });
      content.push(...images);
      if (imagesOmitted) content.push({ type: "text", text: `[${imagesOmitted} image(s) omitted: ${ENTRY_READ_TOOL_NAME} image limit.]` });
      if (page.nextOffset !== undefined) content.push({ type: "text", text:
        `[Next page: ${formatEntryReadCall(entry_id, page.nextOffset)}]` });
      if (!content.length) content.push({ type: "text", text: "[No content on this page.]" });
      return { content, details: undefined, structuredContent: {
        ...page,
        ...(images.length ? { images: images.map(({ type, mimeType, data }) => ({ type, mimeType, data })) } : {}),
        ...(imagesOmitted ? { imagesOmitted } : {}),
      } };
    },
  }));
}

function pageText(text: string, offset: number): { text: string; nextOffset?: number } {
  let count = 0;
  let units = 0;
  let start = 0;
  for (const point of text) {
    if (count === offset) start = units;
    if (count - offset === TEXT_PAGE) return { text: text.slice(start, units), nextOffset: count };
    units += point.length;
    count++;
  }
  return { text: offset >= count ? "" : text.slice(start) };
}
