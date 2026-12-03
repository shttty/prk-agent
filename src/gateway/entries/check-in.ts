import type { EntryCheckIn, EntryRecord } from "../../../shared/entry-bindings/entry-types.ts";
import type { HostContext } from "../host/host-state.ts";
import { commitEntries } from "./commit-entries.ts";

export function entryCheckIn(ctx: HostContext, { entryId, kind, label }: EntryCheckIn): EntryRecord {
  const existing = ctx.entries.records.get(entryId);
  const record = { entryId, kind, label: existing?.label ?? label ?? entryId,
    sessionId: existing?.sessionId ?? null, lastSeenAt: new Date().toISOString() };
  commitEntries(ctx, [record]);
  return record;
}
