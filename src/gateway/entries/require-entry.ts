import { WireError } from "../wire/create-error.ts";
import type { HostContext } from "../host/host-state.ts";

export function requireEntry(ctx: HostContext, entryId: string) {
  const record = ctx.entries.records.get(entryId);
  if (!record) throw new WireError("NOT_FOUND", `Entry ${entryId} is not registered.`);
  return record;
}
