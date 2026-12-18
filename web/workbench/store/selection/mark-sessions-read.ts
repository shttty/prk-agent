import type { StoreContext } from "../store-context-types.ts";
import type { SessionRow } from "../store-types.ts";
import { patch } from "../updates/patch.ts";

export function markSessionsRead(ctx: StoreContext, rows: Iterable<SessionRow> = ctx.state.sessions.values()) {
  const sessions = new Map(ctx.state.sessions);
  for (const row of rows) {
    if (row.done) sessions.set(row.sessionId, { ...row, done: false });
  }
  patch(ctx, { sessions });
}
