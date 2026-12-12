import type { MessagePart } from "../../conversation/conversation-types.ts";
import type { TurnFoldMode } from "../presentation-types.ts";
import { hasText } from "./has-text.ts";

export type PartGroup = { groupKey: string | undefined; indices: number[] };

export function turnGrouping(parts: readonly MessagePart[], mode: TurnFoldMode = "segmented", { foldBefore = 0, showThinking = true, showText = true, groupThinking = true } = {}): PartGroup[] {
  const groups = mode === "whole" ? wholeProcessGrouping(parts, foldBefore) : segmentedGrouping(parts, foldBefore, groupThinking);
  if (showThinking && showText) return groups;
  const visible = (index: number) => {
    const part = parts[index];
    if (part?.type === "text") return showText && hasText(part);
    if (part?.type === "reasoning") return showThinking;
    return true;
  };
  // Determine boundaries before hiding buffered text; a hidden thought cannot add a fold to a lone tool.
  for (const group of groups) if (!group.groupKey || group.groupKey.startsWith("steps:")) group.indices = group.indices.filter(visible);
  return groups.filter(({ groupKey, indices }) => groupKey ? indices.some(visible) : indices.length > 0);
}

function segmentedGrouping(parts: readonly MessagePart[], foldBefore: number, groupThinking: boolean): PartGroup[] {
  const groups: PartGroup[] = [];
  let previousKind: "step" | "interim" | undefined;
  for (const [index, part] of parts.entries()) {
    if (part.type === "text" && !hasText(part)) continue;
    const step = part.type === "tool-call" || (groupThinking && part.type === "reasoning");
    const kind = step ? "step" : part.type === "text" && index < foldBefore ? "interim" : undefined;
    let group = groups.at(-1);
    if (!group || kind !== previousKind) {
      group = { groupKey: kind === "interim" ? `interim:${index}` : undefined, indices: [] };
      groups.push(group);
    }
    // A thought on its own needs no extra fold. The first call anchors the entire run.
    if (part.type === "tool-call") group.groupKey ??= `${groupThinking ? "steps" : "tool"}:${part.toolCallId}`;
    group.indices.push(index);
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
