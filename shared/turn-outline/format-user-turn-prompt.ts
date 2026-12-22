import { readTaskInput } from "../task-input/read-task-input.ts";
import { formatTurnPreview } from "./format-turn-preview.ts";
import { TURN_PROMPT_PREVIEW_LIMIT } from "./turn-outline-constants.ts";

type PromptContent = string | readonly { readonly type?: unknown; readonly text?: unknown }[] | null | undefined;

/** Extract a single-line user prompt preview matching transcript display rules. */
export function formatUserTurnPrompt(content: PromptContent): string {
  if (!content) return "";
  if (typeof content === "string") return formatTurnPreview(readTaskInput(content).text, TURN_PROMPT_PREVIEW_LIMIT);
  const stripped = content.map((block) => block.type === "text" && typeof block.text === "string"
    ? { type: "text", text: readTaskInput(block.text).text } : block);
  return formatTurnPreview(stripped, TURN_PROMPT_PREVIEW_LIMIT);
}
