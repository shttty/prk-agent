import { splitAttachmentReferences } from "../attachment-references/split-attachment-references.ts";
import { parsePeerMessages } from "../session-messages/parse-peer-messages.ts";
import { formatTurnPreview } from "./format-turn-preview.ts";
import { TURN_PROMPT_PREVIEW_LIMIT } from "./turn-outline-constants.ts";

const ATTACHMENT_PREFIX = "[prk-attachment path=";
type PromptContent = string | readonly { readonly type?: unknown; readonly text?: unknown }[] | null | undefined;

/** Extract a single-line prompt preview for a user or peer turn entry, matching transcript display rules. */
export function formatUserTurnPrompt(content: PromptContent, peer = false): string {
  if (!content) return "";
  if (peer) {
    const raw = rawText(content);
    const parsed = parsePeerMessages(raw);
    return formatTurnPreview(parsed?.[0]?.body ?? raw, TURN_PROMPT_PREVIEW_LIMIT);
  }
  if (typeof content === "string") {
    const text = content.includes(ATTACHMENT_PREFIX) ? splitAttachmentReferences(content).text : content;
    return formatTurnPreview(text, TURN_PROMPT_PREVIEW_LIMIT);
  }
  if (!Array.isArray(content)) return "";
  const hasAttachment = content.some((block) => block?.type === "text" && typeof block.text === "string" && block.text.includes(ATTACHMENT_PREFIX));
  if (!hasAttachment) return formatTurnPreview(content, TURN_PROMPT_PREVIEW_LIMIT);
  const stripped = content.map((block) => (
    block?.type === "text" && typeof block.text === "string" && block.text.includes(ATTACHMENT_PREFIX)
      ? { type: "text", text: splitAttachmentReferences(block.text).text }
      : block
  ));
  return formatTurnPreview(stripped, TURN_PROMPT_PREVIEW_LIMIT);
}

function rawText(content: PromptContent): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  const parts: string[] = [];
  for (const block of content) {
    if (block?.type === "text" && typeof block.text === "string") parts.push(block.text);
  }
  return parts.join("\n");
}
