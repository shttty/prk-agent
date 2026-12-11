import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { StoredProjectRecord } from "./project-record-types.ts";
import { parseProjectRecord } from "./parse-project-record.ts";

/** Read every valid `<projectsDirectory>/<id>/project.json` record; skip malformed files without failing the workbench. */
export function readProjectRecords(projectsDirectory: string): StoredProjectRecord[] {
  let ids: string[];
  try {
    ids = readdirSync(projectsDirectory, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return [];
    throw error;
  }
  const records: StoredProjectRecord[] = [];
  for (const id of ids) {
    const file = join(projectsDirectory, id, "project.json");
    try {
      const parsed = parseProjectRecord(JSON.parse(readFileSync(file, "utf8")), id);
      if (parsed) records.push(parsed);
    } catch (error) {
      if (!(error && typeof error === "object" && "code" in error && error.code === "ENOENT")) {
        console.warn(`[${new Date().toISOString()}] WARN skipping unreadable project record ${JSON.stringify(file)}: ${String(error)}`);
      }
    }
  }
  return records.sort((left, right) => left.name.localeCompare(right.name, "zh-CN"));
}
