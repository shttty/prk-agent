import type { MessagePart } from "../../conversation/conversation-types.ts";
import type { TurnFoldMode } from "../presentation-types.ts";
import { hasText } from "./has-text.ts";

export type PartGroup = { groupKey: string | undefined; indices: number[] };

export function turnGrouping(parts: readonly MessagePart[], mode: TurnFoldMode = "segmented", { foldBefore = 0, showThinking = true, showText = true, groupThinking = true } = {}): PartGroup[] {
  const whole = mode === "whole";
  const groups: PartGroup[] = [];
  let previousKind: "step" | "interim" | undefined;
  for (const [index, part] of parts.entries()) {
    if (part.type === "text" && !hasText(part)) continue;
    // Segmented mode keeps boundaries even while streaming text is buffered.
    const visible = part.type === "text" ? showText : part.type === "reasoning" ? showThinking : true;
    if (whole && !visible) continue;
    const interim = part.type === "text" && index < foldBefore;
    const step = part.type === "tool-call" || ((whole || groupThinking) && part.type === "reasoning");
    const kind = step || (whole && interim) ? "step" : interim ? "interim" : undefined;
    let group = groups.at(-1);
    if (!group || kind !== previousKind) {
      const groupKey = kind === "interim" ? `interim:${index}` : kind === "step" && whole ? `process:${index}` : undefined;
      group = { groupKey, indices: [] };
      groups.push(group);
    }
    // In segmented mode a lone thought needs no fold; the first call anchors the run.
    if (part.type === "tool-call") group.groupKey ??= `${groupThinking ? "steps" : "tool"}:${part.toolCallId}`;
    if (visible) group.indices.push(index);
    previousKind = kind;
  }
  return groups.filter(({ indices }) => indices.length > 0);
}
