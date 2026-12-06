import type { SavedSendEntry } from "../session-storage-types.ts";
import { MAX_TEXT } from "../session-storage-constants.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { sanitizeAttachments } from "./sanitize-attachments.ts";
import { sanitizeReferences } from "./sanitize-references.ts";

const MAX_SAVED_SENDS = 16;

export function normalizeSendReceipts(value: unknown): SavedSendEntry[] {
  if (!Array.isArray(value)) return [];
  const sends: SavedSendEntry[] = [];
  for (const entry of value) {
    if (!Array.isArray(entry) || typeof entry[0] !== "string" || entry[0].length > 256 || !isRecord(entry[1])) continue;
    const { text, streamId, status, error, unconfirmable, optimistic } = entry[1];
    if (typeof text !== "string" || text.length > MAX_TEXT || (streamId !== null && typeof streamId !== "string") || (status !== "failed" && status !== "unknown")) continue;
    const saved: SavedSendEntry[1] = { text, streamId, status };
    if (typeof error === "string") saved.error = error;
    if (status === "unknown" && (unconfirmable === true || streamId === null)) saved.unconfirmable = true;
    if (isRecord(optimistic) && typeof optimistic.sentAt === "number" && Number.isFinite(optimistic.sentAt)) {
      saved.optimistic = { sentAt: optimistic.sentAt, mode: optimistic.mode === "plain" ? "plain" : "auto", attachments: sanitizeAttachments(optimistic.attachments), references: sanitizeReferences(optimistic.references) };
    }
    sends.push([entry[0], saved]);
  }
  return sends.slice(-MAX_SAVED_SENDS);
}
