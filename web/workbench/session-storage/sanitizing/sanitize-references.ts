import type { StoredReference } from "../session-storage-types.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { MAX_TEXT } from "../session-storage-constants.ts";

const OPTIONAL_KEYS = ["target", "sessionId", "entryId", "path", "name", "text"] as const;

export function sanitizeReferences(entries: unknown): StoredReference[] {
  if (!Array.isArray(entries)) return [];
  const references: StoredReference[] = [];
  for (const entry of entries) {
    if (!isRecord(entry) || typeof entry.source !== "string") continue;
    if (entry.type !== "message" && entry.type !== "session" && entry.type !== "target-file") continue;
    const reference: StoredReference = { type: entry.type, source: entry.source.slice(0, 512) };
    for (const key of OPTIONAL_KEYS) {
      const value = entry[key];
      if (typeof value === "string") reference[key] = value.slice(0, key === "text" ? MAX_TEXT : 4096);
    }
    if (typeof entry.offset === "number" && Number.isSafeInteger(entry.offset) && entry.offset >= 0) reference.offset = entry.offset;
    if (entry.type === "message" && typeof entry.note === "string") reference.note = entry.note.slice(0, MAX_TEXT);
    references.push(reference);
  }
  return references;
}
