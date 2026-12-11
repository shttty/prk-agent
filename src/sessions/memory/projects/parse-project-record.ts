import type { StoredProjectRecord } from "./project-record-types.ts";

/** Validate and normalize one persisted `project.json` object against its directory id. */
export function parseProjectRecord(raw: unknown, expectedId: string): StoredProjectRecord | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const record = raw as Record<string, unknown>;
  if (record.id !== expectedId || typeof record.name !== "string" || !record.name.trim()) return undefined;
  const created = typeof record.created === "string" && Number.isFinite(Date.parse(record.created)) ? record.created : undefined;
  const archived = record.archived === true;
  const defaultTarget = typeof record.defaultTarget === "string" && record.defaultTarget.trim() ? record.defaultTarget.trim() : undefined;
  const defaultCwd = defaultTarget && typeof record.defaultCwd === "string" && record.defaultCwd.trim() ? record.defaultCwd.trim() : undefined;
  return {
    id: expectedId,
    name: record.name.trim(),
    ...(created ? { created } : {}),
    archived,
    ...(defaultTarget ? { defaultTarget } : {}),
    ...(defaultCwd ? { defaultCwd } : {}),
  };
}
