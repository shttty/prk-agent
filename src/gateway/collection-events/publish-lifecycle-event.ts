import type { HostContext } from "../host/host-state.ts";
import type { StoredSession } from "../../sessions/history/history-types.ts";
import { publishCollectionEvent } from "./publish-collection-event.ts";
import type { SessionLifecycleEvent } from "../../sessions/collection/collection-types.ts";

/** Events after which the session's workbench row changed; they carry that row so observers upsert it. */
const ROW_EVENTS = new Set(["session_derivation_changed", "session_renamed", "session_unarchived", "session_recovered", "session_recovery_failed", "session_project_assigned", "session_project_renamed"]);

export function publish(ctx: HostContext, type: string, entry: StoredSession, details?: Readonly<Record<string, unknown>>): void {
    const lifecycle = type !== "session_monitor" && type !== "session_attention_changed";
    if (lifecycle) ctx.methods.reconcileMonitor();
    dispatch(ctx, type, entry.sessionId, { ...details, ...changedRow(ctx, type, entry, details) });
  }

function dispatch(ctx: HostContext, type: string, sessionId: string, details: Record<string, unknown>): void {
  const event: SessionLifecycleEvent = { type, sessionId, timestamp: new Date().toISOString(), ...(Object.keys(details).length ? { details } : {}) };
  publishCollectionEvent(ctx, event);
}

/** The one row this event changed: the session's row, or for an archive its archive group. Unreadable rows are omitted. */
function changedRow(ctx: HostContext, type: string, entry: StoredSession, details?: Readonly<Record<string, unknown>>): Record<string, unknown> {
  try {
    if (type === "session_archived") {
      const archiveGroup = ctx.methods.archiveGroups([]).find((group) => group.group === details?.group);
      return archiveGroup === undefined ? {} : { archiveGroup };
    }
    const current = ROW_EVENTS.has(type) ? ctx.host.history.get(entry.sessionId) : undefined;
    return current === undefined || current.archived ? {} : { session: ctx.methods.managedSessionSnapshot(current) };
  } catch { return {}; }
}
