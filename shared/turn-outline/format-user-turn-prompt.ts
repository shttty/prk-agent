import { readTaskInput } from "../task-input/read-task-input.ts";
import { parsePeerMessages } from "../session-messages/parse-peer-messages.ts";
import { formatTurnPreview } from "./format-turn-preview.ts";
import { TURN_PROMPT_PREVIEW_LIMIT } from "./turn-outline-constants.ts";

type PromptContent = string | readonly { readonly type?: unknown; readonly text?: unknown }[] | null | undefined;

/** Extract a single-line prompt preview for a user or peer turn entry, matching transcript display rules. */
export function formatUserTurnPrompt(content: PromptContent, peer = false): string {
  if (!content) return "";
  if (peer) {
    const raw = rawText(content);
    const parsed = parsePeerMessages(raw);
    return formatTurnPreview(parsed?.[0]?.body ?? raw, TURN_PROMPT_PREVIEW_LIMIT);
  }
  if (typeof content === "string") return formatTurnPreview(readTaskInput(content).text, TURN_PROMPT_PREVIEW_LIMIT);
  const stripped = content.map((block) => block.type === "text" && typeof block.text === "string"
    ? { type: "text", text: readTaskInput(block.text).text } : block);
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
