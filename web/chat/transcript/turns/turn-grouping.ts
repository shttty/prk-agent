import type { MessagePart } from "../../conversation/conversation-types.ts";
import type { TurnFoldMode } from "../presentation-types.ts";
import { hasText } from "./has-text.ts";

export type PartGroup = { groupKey: string | undefined; indices: number[] };

export function turnGrouping(parts: readonly MessagePart[], finished: boolean, mode: TurnFoldMode = "segmented", { showThinking = true, showText = true } = {}): PartGroup[] {
  const groups = mode === "whole" ? wholeProcessGrouping(parts, finished) : segmentedGrouping(parts);
  if (showThinking && showText) return groups;
  const visible = (index: number) => {
    const part = parts[index];
    if (part?.type === "text") return showText && hasText(part);
    if (part?.type === "reasoning") return showThinking;
    return true;
  };
  // Keep keyed folds intact so toggling visibility cannot change tool counts or disclosure identity.
  for (const group of groups) if (!group.groupKey) group.indices = group.indices.filter(visible);
  return groups.filter(({ groupKey, indices }) => groupKey ? indices.some(visible) : indices.length > 0);
}

function segmentedGrouping(parts: readonly MessagePart[]): PartGroup[] {
  const groups: PartGroup[] = [];
  for (const [index, part] of parts.entries()) {
    if (part.type === "text" && !hasText(part)) continue;
    // ThinkingPart has its own disclosure; only adjacent calls share a process fold.
    const groupKey = part.type === "tool-call" ? `tool:${part.toolCallId}` : undefined;
    const previous = groups.at(-1);
    if (previous && Boolean(previous.groupKey) === Boolean(groupKey)) previous.indices.push(index);
    else groups.push({ groupKey, indices: [index] });
  }
  return groups;
}

/**
 * Parts up to the last tool call or thinking row are the turn's process; the rest is the answer. A finished turn may
 * end with housekeeping calls after its answer (e.g. acknowledging a child result) and an empty text: then the last
 * non-empty text is the answer and stays outside the collapsed process.
 */
function wholeProcessGrouping(parts: readonly MessagePart[], finished: boolean): PartGroup[] {
  const last = parts.findLastIndex((part) => part.type === "tool-call" || part.type === "reasoning");
  const all = parts.map((_, index) => index);
  if (last < 0) return [{ groupKey: undefined, indices: all }];
  const tail = all.slice(last + 1);
  if (finished && !tail.some((index) => hasText(parts[index]))) {
    const answer = parts.findLastIndex(hasText);
    if (answer >= 0 && answer < last) {
      return [
        { groupKey: "process", indices: all.filter((index) => index !== answer && index <= last) },
        { groupKey: undefined, indices: [answer, ...tail] },
      ];
    }
  }
  const groups: PartGroup[] = [{ groupKey: "process", indices: all.slice(0, last + 1) }];
  if (tail.length) groups.push({ groupKey: undefined, indices: tail });
  return groups;
}
