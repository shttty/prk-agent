import type { HostContext } from "../host/host-state.ts";
import { commitEntries } from "./commit-entries.ts";

export function unbindSessionEntries(ctx: HostContext, sessionId: string): void {
  const changed = [...ctx.entries.records.values()].filter((record) => record.sessionId === sessionId)
    .map((record) => ({ ...record, sessionId: null }));
  commitEntries(ctx, changed);
}
