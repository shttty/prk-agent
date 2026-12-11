import { readFileSync } from "node:fs";
import { join } from "node:path";
import { commit } from "../batches/commit-files.ts";
import type { ProjectRecordPatch, StoredProjectRecord } from "./project-record-types.ts";
import { parseProjectRecord } from "./parse-project-record.ts";

/** Atomically update fields of an existing `<projectsDirectory>/<id>/project.json` record. */
export function updateProjectRecord(projectsDirectory: string, id: string, patch: ProjectRecordPatch): StoredProjectRecord {
  const path = join(projectsDirectory, id, "project.json");
  const before = readFileSync(path, "utf8");
  const current = JSON.parse(before);
  if (!parseProjectRecord(current, id)) throw new Error(`Invalid project registry entry for ${id}.`);
  const next: Record<string, unknown> = { ...current };
  if (patch.name !== undefined) next.name = patch.name.trim();
  if (patch.archived !== undefined) next.archived = patch.archived;
  if ("defaultTarget" in patch) {
    if (patch.defaultTarget === null || patch.defaultTarget === undefined) {
      delete next.defaultTarget;
      delete next.defaultCwd;
    } else {
      next.defaultTarget = patch.defaultTarget.trim();
    }
  }
  if ("defaultCwd" in patch) {
    if (patch.defaultCwd === null || patch.defaultCwd === undefined || typeof next.defaultTarget !== "string") {
      delete next.defaultCwd;
    } else {
      next.defaultCwd = patch.defaultCwd.trim();
    }
  }
  const after = `${JSON.stringify(next, null, 2)}\n`;
  if (after !== before) commit(new Map([[path, { before, after }]]));
  const parsed = parseProjectRecord(next, id);
  if (!parsed) throw new Error(`Invalid project registry entry for ${id}.`);
  return parsed;
}
