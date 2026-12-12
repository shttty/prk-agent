import type { HostContext } from "../host/host-state.ts";
import type { ActiveChildrenSource } from "../../sessions/host/host-types.ts";
import type { StoredSession } from "../../sessions/history/history-types.ts";
import { readDerivedSession } from "../../sessions/derivation/read-derived-session.ts";

const STATE_EVENTS = new Set(["session_starting", "session_running", "session_background", "session_idle", "session_closing", "session_closed"]);
const MANAGEMENT_EVENTS = new Set(["session_derivation_changed", "session_archived", "session_awake", "session_sleeping", "session_recovered", "session_recovery_failed"]);

export function activeChildrenSource(ctx: HostContext, ownerId: string): ActiveChildrenSource {
  let active = hasActiveDescendant(ctx, ownerId);
  return { get: () => Boolean(active), get notificationOnly() { return active === "notification"; }, subscribe(listener) {
    let scheduled = false;
    let disposed = false;
    const refresh = () => {
      if (ctx.lifecycle.closing) return;
      const next = hasActiveDescendant(ctx, ownerId);
      if (next) {
        if (!active || (active === "notification" && next === true)) { active = next; listener(); }
      } else if (active && !scheduled) {
        scheduled = true;
        // Finish the child's lifecycle dispatch, including synchronous admission of its report to an awake owner.
        queueMicrotask(() => {
          scheduled = false;
          if (disposed || ctx.lifecycle.closing || hasActiveDescendant(ctx, ownerId)) return;
          active = false;
          listener();
        });
      }
    };
    const offCollection = ctx.host.collection.subscribe(({ type, sessionId }) => {
      if (sessionId !== ownerId && STATE_EVENTS.has(type)) refresh();
    });
    const offManagement = ctx.methods.subscribeSessions((event) => {
      if (event.sessionId !== ownerId && MANAGEMENT_EVENTS.has(event.type)) refresh();
    });
    refresh();
    return () => { disposed = true; offCollection(); offManagement(); };
  } };
}

function hasActiveDescendant(ctx: HostContext, ownerId: string): boolean | "notification" {
  let notices = false;
  for (const sessionId of ctx.host.collection.activeSessionIds()) {
    if (sessionId === ownerId) continue;
    try {
      const child = ctx.host.history.get(sessionId);
      if (!child || child.sleeping && ctx.host.collection.stateOf(sessionId) !== "starting") continue;
      if (!ownedBy(ctx, child, ownerId)) continue;
      if (!ctx.host.collection.get(sessionId)?.host.notificationOnly) return true;
      notices = true;
    } catch (error) {
      console.error(`[${new Date().toISOString()}] Gateway could not read active ownership for session ${sessionId}: ${String(error)}`);
    }
  }
  return notices ? "notification" : false;
}

function ownedBy(ctx: HostContext, child: StoredSession, ownerId: string): boolean {
  const visited = new Set<string>();
  let current: StoredSession | undefined = child;
  while (current && !current.archived && !visited.has(current.sessionId)) {
    visited.add(current.sessionId);
    const owner: string | null | undefined = readDerivedSession(current.manager, ctx.derivation.derivationSchemas)?.owner;
    if (owner === ownerId) return true;
    current = owner ? ctx.host.history.get(owner) : undefined;
  }
  return false;
}
