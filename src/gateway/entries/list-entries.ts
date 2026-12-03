import type { HostContext } from "../host/host-state.ts";

export function entryList(ctx: HostContext) {
  return { entries: [...ctx.entries.records.values()] };
}
