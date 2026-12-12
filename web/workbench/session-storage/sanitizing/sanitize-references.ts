import type { StoredReference } from "../session-storage-types.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { MAX_TEXT } from "../session-storage-constants.ts";

const OPTIONAL_KEYS = ["target", "targetIdentity", "sessionId", "entryId", "path", "name", "text"] as const;

export function sanitizeReferences(entries: unknown): StoredReference[] {
  if (!Array.isArray(entries)) return [];
  const references: StoredReference[] = [];
  for (const entry of entries) {
    if (!isRecord(entry) || typeof entry.type !== "string" || typeof entry.source !== "string") continue;
    const reference: StoredReference = { type: entry.type.slice(0, 512), source: entry.source.slice(0, 512) };
    for (const key of OPTIONAL_KEYS) {
      const value = entry[key];
      if (typeof value === "string") reference[key] = value.slice(0, key === "text" ? MAX_TEXT : 4096);
    }
    if (typeof entry.offset === "number" && Number.isSafeInteger(entry.offset) && entry.offset >= 0) reference.offset = entry.offset;
    references.push(reference);
  }
  return references;
}
