import { randomUUID } from "node:crypto";
import { existsSync, linkSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ProjectRecordOptions, StoredProjectRecord } from "./project-record-types.ts";
import { parseProjectRecord } from "./parse-project-record.ts";

/** Register once and return the authoritative record from the shared project file. */
export function ensureProjectRecord(projectsDirectory: string, id: string, name: string, created: string, options?: ProjectRecordOptions): StoredProjectRecord {
  if (!id.trim() || id === "." || id === ".." || /[\\/\p{Cc}]/u.test(id)) throw new Error(`Invalid project id ${JSON.stringify(id)}.`);
  const directory = join(projectsDirectory, id);
  const file = join(directory, "project.json");
  if (existsSync(file)) return readRecord(file, id);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const defaultTarget = options?.defaultTarget?.trim() || undefined;
  const defaultCwd = defaultTarget && options?.defaultCwd?.trim() ? options.defaultCwd.trim() : undefined;
  const record = {
    id,
    name: name.trim(),
    created,
    archived: options?.archived === true,
    ...(defaultTarget ? { defaultTarget } : {}),
    ...(defaultCwd ? { defaultCwd } : {}),
  };
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 });
    // linkSync publishes atomically and, unlike rename, refuses to replace an existing record.
    try { linkSync(temporary, file); }
    catch (error) { if (!(error && typeof error === "object" && "code" in error && error.code === "EEXIST")) throw error; }
  } finally {
    rmSync(temporary, { force: true });
  }
  return readRecord(file, id);
}

function readRecord(path: string, id: string): StoredProjectRecord {
  const parsed = parseProjectRecord(JSON.parse(readFileSync(path, "utf8")), id);
  if (!parsed) throw new Error(`Invalid project registry entry for ${id}.`);
  return parsed;
}
