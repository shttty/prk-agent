import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ENTRY_ID_PATTERN } from "../../../shared/entry-bindings/entry-identity.ts";
import type { HostContext } from "../host/host-state.ts";
import { object } from "../wire/is-record.ts";

export function openEntries(ctx: HostContext): void {
  const path = join(ctx.host.paths.home, "entry-bindings.json");
  ctx.entries = { path, records: new Map(), online: new Map() };
  let text: string;
  try { text = readFileSync(path, "utf8"); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
  const records: unknown = JSON.parse(text);
  if (!object(records)) throw new Error("Invalid entry-bindings.json: expected a table of entry IDs.");
  const identity = new RegExp(ENTRY_ID_PATTERN);
  for (const [entryId, record] of Object.entries(records)) {
    if (!identity.test(entryId) || !object(record) || typeof record.kind !== "string" || !entryId.startsWith(`${record.kind}:`)
      || typeof record.label !== "string" || !record.label.trim() || (record.sessionId !== null && typeof record.sessionId !== "string")
      || typeof record.lastSeenAt !== "string" || !Number.isFinite(Date.parse(record.lastSeenAt))) {
      throw new Error(`Invalid entry-bindings.json record: ${entryId}`);
    }
    const { kind, label, sessionId, lastSeenAt } = record;
    ctx.entries.records.set(entryId, { entryId, kind, label, sessionId, lastSeenAt });
  }
}
