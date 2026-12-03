import { renameSync, rmSync, writeFileSync } from "node:fs";
import type { EntryRecord } from "../../../shared/entry-bindings/entry-types.ts";
import { publishCollectionEvent } from "../collection-events/publish-collection-event.ts";
import type { HostContext } from "../host/host-state.ts";

export function commitEntries(ctx: HostContext, changed: EntryRecord[]): void {
  if (!changed.length) return;
  const { path, records } = ctx.entries;
  const next = new Map(records);
  for (const record of changed) next.set(record.entryId, record);
  const stored = Object.fromEntries([...next.values()].map(({ entryId, ...record }) => [entryId, record]));
  const temporary = `${path}.tmp`;
  try {
    writeFileSync(temporary, `${JSON.stringify(stored, null, 2)}\n`);
    renameSync(temporary, path);
  } finally { rmSync(temporary, { force: true }); }
  ctx.entries.records = next;
  const timestamp = new Date().toISOString();
  for (const record of changed) publishCollectionEvent(ctx, { type: "entry_changed", timestamp, details: record });
}
