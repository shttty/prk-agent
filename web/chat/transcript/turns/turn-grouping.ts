import type { MessagePart } from "../../conversation/conversation-types.ts";
import type { TurnFoldMode } from "../presentation-types.ts";
import { hasText } from "./has-text.ts";

export type PartGroup = { groupKey: string | undefined; indices: number[] };

export function turnGrouping(parts: readonly MessagePart[], mode: TurnFoldMode = "segmented", { foldBefore = 0, showThinking = true, showText = true } = {}): PartGroup[] {
  const groups = mode === "whole" ? wholeProcessGrouping(parts, foldBefore) : segmentedGrouping(parts, foldBefore);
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

function segmentedGrouping(parts: readonly MessagePart[], foldBefore: number): PartGroup[] {
  const groups: PartGroup[] = [];
  let previousKind: "tool" | "interim" | undefined;
  for (const [index, part] of parts.entries()) {
    if (part.type === "text" && !hasText(part)) continue;
    const kind = part.type === "tool-call" ? "tool" : part.type === "text" && index < foldBefore ? "interim" : undefined;
    const previous = groups.at(-1);
    if (previous && kind === previousKind) previous.indices.push(index);
    else {
      const groupKey = part.type === "tool-call" ? `tool:${part.toolCallId}` : kind ? `interim:${index}` : undefined;
      groups.push({ groupKey, indices: [index] });
    }
    previousKind = kind;
  }
  return groups;
}

function wholeProcessGrouping(parts: readonly MessagePart[], foldBefore: number): PartGroup[] {
  const process: number[] = [];
  const body: number[] = [];
  for (const [index, part] of parts.entries()) {
    if (part.type === "text" && !hasText(part)) continue;
    if (part.type === "text" && index >= foldBefore) body.push(index);
    else process.push(index);
  }
  const groups: PartGroup[] = [];
  if (process.length) groups.push({ groupKey: "process", indices: process });
  if (body.length) groups.push({ groupKey: undefined, indices: body });
  return groups;
}
