import type { TurnOutline, TurnOutlineEntry } from "../../../../src/gateway/wire/web-types.ts";
import { isRecord } from "../../payloads/is-record.ts";

/** Validate a Gateway turnOutline payload once at the HTTP boundary. */
export function validTurnOutline(value: unknown): value is TurnOutline {
  return isRecord(value)
    && (value.historyThrough === null || typeof value.historyThrough === "string")
    && Array.isArray(value.turns)
    && value.turns.every(isTurnOutlineEntry);
}

function isTurnOutlineEntry(entry: unknown): entry is TurnOutlineEntry {
  return isRecord(entry)
    && typeof entry.turn === "number" && Number.isSafeInteger(entry.turn) && entry.turn >= 1
    && typeof entry.entryId === "string" && entry.entryId.length > 0
    && typeof entry.prompt === "string"
    && typeof entry.response === "string";
}
