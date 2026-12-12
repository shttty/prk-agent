import type { StoredAttachment } from "../session-storage-types.ts";
import { isRecord } from "../../payloads/is-record.ts";

/** Uploaded attachments only: an upload in flight does not survive the page. */
export function sanitizeAttachments(entries: unknown): StoredAttachment[] {
  if (!Array.isArray(entries)) return [];
  const attachments: StoredAttachment[] = [];
  for (const entry of entries) {
    if (!isRecord(entry) || typeof entry.id !== "string" || typeof entry.name !== "string" || typeof entry.type !== "string" || typeof entry.path !== "string" || !entry.path.startsWith("/")) continue;
    const size = typeof entry.size === "number" && Number.isSafeInteger(entry.size) && entry.size >= 0 ? entry.size : 0;
    attachments.push({ id: entry.id.slice(0, 64), name: entry.name.slice(0, 512), type: entry.type.slice(0, 128), size, loaded: size, path: entry.path, ...(typeof entry.offset === "number" && Number.isSafeInteger(entry.offset) && entry.offset >= 0 ? { offset: entry.offset } : {}) });
  }
  return attachments;
}
