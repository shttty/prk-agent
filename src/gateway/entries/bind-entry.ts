import type { EntryRecord } from "../../../shared/entry-bindings/entry-types.ts";
import type { HostContext } from "../host/host-state.ts";
import { commitEntries } from "./commit-entries.ts";
import { requireEntry } from "./require-entry.ts";

export function entryBind(ctx: HostContext, entryId: string, sessionId: string | null): EntryRecord {
  const current = requireEntry(ctx, entryId);
  if (sessionId !== null) ctx.methods.storedSession(sessionId);
  if (current.sessionId === sessionId) return current;
  const record = { ...current, sessionId };
  commitEntries(ctx, [record]);
  return record;
}
