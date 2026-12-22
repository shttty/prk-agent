import type { SessionManager } from "@earendil-works/pi-coding-agent";
import { formatTurnPreview } from "../../../shared/turn-outline/format-turn-preview.ts";
import { formatUserTurnPrompt } from "../../../shared/turn-outline/format-user-turn-prompt.ts";
import { TURN_RESPONSE_PREVIEW_LIMIT } from "../../../shared/turn-outline/turn-outline-constants.ts";
import type { TurnOutline, TurnOutlineEntry } from "../../../shared/turn-outline/turn-outline-types.ts";
import { reuseProjection } from "./projection-cache/reuse-projection.ts";

/** Extract the current branch's lightweight turn outline directly from SessionManager, cached by (entryCount, leafId). */
export function projectTurnOutline(manager: SessionManager): TurnOutline {
  return reuseProjection(manager, "turn-outline", undefined, () => buildTurnOutline(manager));
}

function buildTurnOutline(manager: SessionManager): TurnOutline {
  const branch = manager.getBranch();
  const turns: TurnOutlineEntry[] = [];
  let current: { turn: number; entryId: string; prompt: string; response: string } | null = null;
  for (const entry of branch) {
    if (entry.type === "message" && entry.message.role === "user") {
      if (current) turns.push(Object.freeze(current));
      current = {
        turn: turns.length + 1,
        entryId: entry.id,
        prompt: formatUserTurnPrompt(entry.message.content),
        response: "",
      };
      continue;
    }
    if (!current || entry.type !== "message" || entry.message.role !== "assistant") continue;
    const response = formatTurnPreview(entry.message.content, TURN_RESPONSE_PREVIEW_LIMIT);
    if (response) current.response = response;
  }
  if (current) turns.push(Object.freeze(current));
  return Object.freeze({ historyThrough: manager.getLeafId(), turns: Object.freeze(turns) });
}
