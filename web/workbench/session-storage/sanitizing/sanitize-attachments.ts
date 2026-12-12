import type { StoredAttachment } from "../session-storage-types.ts";
import { isRecord } from "../../payloads/is-record.ts";

/** In-flight metadata exists only in this page's draft cache, never in persistent receipts. */
export function sanitizeAttachments(entries: unknown, includePending = false): StoredAttachment[] {
  if (!Array.isArray(entries)) return [];
  const attachments: StoredAttachment[] = [];
  for (const entry of entries) {
    if (!isRecord(entry) || typeof entry.id !== "string" || typeof entry.name !== "string" || typeof entry.type !== "string") continue;
    const path = typeof entry.path === "string" && entry.path.startsWith("/") ? entry.path : undefined;
    if (!path && (!includePending || entry.path !== undefined)) continue;
    const size = typeof entry.size === "number" && Number.isSafeInteger(entry.size) && entry.size >= 0 ? entry.size : 0;
    const loaded = path ? size : typeof entry.loaded === "number" ? entry.loaded : 0;
    attachments.push({ id: entry.id.slice(0, 64), name: entry.name.slice(0, 512), type: entry.type.slice(0, 128), size, loaded,
      ...(path ? { path } : typeof entry.error === "string" ? { error: entry.error } : {}),
      ...(typeof entry.offset === "number" && Number.isSafeInteger(entry.offset) && entry.offset >= 0 ? { offset: entry.offset } : {}) });
  }
  return attachments;
}
