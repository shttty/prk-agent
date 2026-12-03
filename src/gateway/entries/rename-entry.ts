import type { EntryRecord } from "../../../shared/entry-bindings/entry-types.ts";
import type { HostContext } from "../host/host-state.ts";
import { commitEntries } from "./commit-entries.ts";
import { requireEntry } from "./require-entry.ts";

export function entryRename(ctx: HostContext, entryId: string, label: string): EntryRecord {
  const current = requireEntry(ctx, entryId);
  if (current.label === label) return current;
  const record = { ...current, label };
  commitEntries(ctx, [record]);
  return record;
}
