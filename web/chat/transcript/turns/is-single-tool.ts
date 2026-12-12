import type { MessagePart } from "../../conversation/conversation-types.ts";

export function isSingleTool(indices: readonly number[], parts: readonly MessagePart[]) {
  return indices.length === 1 && indices.some((index) => parts[index]?.type === "tool-call");
}
