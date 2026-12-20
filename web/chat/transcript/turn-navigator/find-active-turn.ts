import type { ThreadMessage } from "@assistant-ui/react";
import { projectedMessage } from "../../conversation/messages/projected-message.ts";
import { isAtTranscriptEnd } from "../is-at-transcript-end.ts";
import type { TurnRailItem } from "./turn-navigator-types.ts";

/** Determine which turn currently occupies the transcript reading focal line (or the last loaded turn when at bottom). */
export function findActiveTurn(
  viewport: HTMLElement | null,
  threadMessages: readonly ThreadMessage[],
  items: readonly TurnRailItem[],
): number | null {
  if (!viewport || items.length < 2) return null;
  const turnByEntryId = new Map<string, number>();
  const turnByMessageId = new Map<string, number>();
  let lastLoadedTurn: number | null = null;
  for (const item of items) {
    if (!item.loaded) continue;
    lastLoadedTurn = item.turn;
    if (item.entryId) turnByEntryId.set(item.entryId, item.turn);
    if (item.messageId) turnByMessageId.set(item.messageId, item.turn);
  }
  if (lastLoadedTurn === null) return null;
  if (isAtTranscriptEnd(viewport)) return lastLoadedTurn;

  const messageToTurn = new Map<string, number>();
  let currentTurn: number | null = null;
  for (const row of threadMessages) {
    const custom = projectedMessage(row)?.metadata.custom;
    const byEntry = custom?.entryId ? turnByEntryId.get(custom.entryId) : undefined;
    const byId = turnByMessageId.get(row.id);
    if (byEntry !== undefined) currentTurn = byEntry;
    else if (byId !== undefined) currentTurn = byId;
    if (currentTurn !== null) messageToTurn.set(row.id, currentTurn);
  }

  const viewportRect = viewport.getBoundingClientRect();
  const focalY = viewportRect.top + Math.min(96, viewport.clientHeight * 0.25);
  const rows = viewport.querySelectorAll<HTMLElement>("[data-message-id]");
  let aboveCandidate: number | null = null;
  let firstVisible: number | null = null;
  for (const node of rows) {
    const id = node.getAttribute("data-message-id");
    const entryId = node.getAttribute("data-entry-id");
    const turn = (id ? messageToTurn.get(id) : undefined) ?? (entryId ? turnByEntryId.get(entryId) : undefined);
    if (turn === undefined) continue;
    if (node.matches(".pi-message-peer") && node.closest("details[data-arrival]:not([open])")) continue;
    const rect = node.getBoundingClientRect();
    if (rect.height === 0) continue;
    if (rect.top <= focalY && rect.bottom >= focalY) return turn;
    if (rect.top <= focalY) aboveCandidate = turn;
    else if (firstVisible === null && rect.bottom > viewportRect.top) firstVisible = turn;
  }
  return aboveCandidate ?? firstVisible ?? lastLoadedTurn;
}
