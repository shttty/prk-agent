import type { ProjectSnapshot } from "../../../src/gateway/wire/web-types.ts";
import { isRecord } from "./is-record.ts";

/** Active project snapshots come from the Gateway's workbench snapshot, collection stream and project routes. */
export function normalizeProject(value: unknown): ProjectSnapshot | null {
  if (!isRecord(value) || typeof value.id !== "string" || !value.id.trim() || typeof value.name !== "string" || !value.name.trim()) return null;
  const created = typeof value.created === "string" ? value.created : undefined;
  const defaultTarget = typeof value.defaultTarget === "string" && value.defaultTarget.trim() ? value.defaultTarget.trim() : undefined;
  const defaultCwd = defaultTarget && typeof value.defaultCwd === "string" && value.defaultCwd.trim() ? value.defaultCwd.trim() : undefined;
  return {
    id: value.id,
    name: value.name.trim(),
    ...(created ? { created } : {}),
    ...(defaultTarget ? { defaultTarget } : {}),
    ...(defaultCwd ? { defaultCwd } : {}),
  };
}
