import type { EntryRecord } from "../../../src/gateway/wire/web-types.ts";
import { isRecord } from "./is-record.ts";

/** Entry records come from the Gateway's workbench snapshot and collection stream. */
export function normalizeEntry(value: unknown): EntryRecord | null {
  if (!isRecord(value)) return null;
  const { entryId, kind, label, sessionId, lastSeenAt } = value;
  if (typeof entryId !== "string" || typeof kind !== "string" || typeof label !== "string" ||
      (sessionId !== null && typeof sessionId !== "string") || typeof lastSeenAt !== "string") return null;
  return { entryId, kind, label, sessionId, lastSeenAt };
}
