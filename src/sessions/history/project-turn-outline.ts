import type { SessionManager } from "@earendil-works/pi-coding-agent";
import { PEER_MESSAGE_CUSTOM_TYPE } from "../../../shared/session-messages/peer-message-constants.ts";
import { formatTurnPreview } from "../../../shared/turn-outline/format-turn-preview.ts";
import { formatUserTurnPrompt } from "../../../shared/turn-outline/format-user-turn-prompt.ts";
import { TURN_RESPONSE_PREVIEW_LIMIT } from "../../../shared/turn-outline/turn-outline-constants.ts";
import type { TurnOutline, TurnOutlineEntry } from "../../../shared/turn-outline/turn-outline-types.ts";
import { reuseProjection } from "./projection-cache/reuse-projection.ts";
import { startsHistoryTurn } from "./starts-history-turn.ts";

/** Extract the current branch's lightweight turn outline directly from SessionManager, cached by (entryCount, leafId). */
export function projectTurnOutline(manager: SessionManager): TurnOutline {
  return reuseProjection(manager, "turn-outline", undefined, () => buildTurnOutline(manager));
}

function buildTurnOutline(manager: SessionManager): TurnOutline {
  const branch = manager.getBranch();
  const turns: TurnOutlineEntry[] = [];
  let current: { turn: number; entryId: string; prompt: string; response: string } | null = null;
  for (const entry of branch) {
    if (startsHistoryTurn(entry)) {
      if (current) turns.push(Object.freeze(current));
      const peer = entry.type === "custom_message" && entry.customType === PEER_MESSAGE_CUSTOM_TYPE;
      const content = peer ? entry.content : entry.type === "message" && entry.message.role === "user" ? entry.message.content : "";
      current = {
        turn: turns.length + 1,
        entryId: entry.id,
        prompt: formatUserTurnPrompt(content, peer),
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
