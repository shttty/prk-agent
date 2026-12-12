import { join } from "node:path";
import type { HostContext } from "../host/host-state.ts";
import { loadSubscriptions } from "./storage/load-subscriptions.ts";
import { replaceSubscriptions } from "./replace-subscriptions.ts";
import { observeSessionEvent } from "./observe-session-event.ts";

export function openSessionSubscriptions(ctx: HostContext): void {
  const path = join(ctx.host.paths.home, "session-subscriptions.json");
  const saved = loadSubscriptions(path, ctx.host.config.limits);
  const rows = saved.filter(({ subscriber, target }) => {
    if (subscriber === target) return false;
    try {
      ctx.methods.storedSession(subscriber);
      ctx.methods.storedSession(target);
      return true;
    } catch { return false; } // Missing, archived or unreadable endpoint.
  });
  ctx.subscriptions = { path, rows: saved, observed: new Map(), archiving: new Set() };
  if (rows.length !== saved.length) {
    replaceSubscriptions(ctx, rows);
    console.error(`[${new Date().toISOString()}] Gateway pruned ${saved.length - rows.length} stale session subscription(s) at startup.`);
  }
  for (const { target } of rows) {
    const entry = ctx.methods.stored(target);
    ctx.subscriptions.observed.set(target, { state: entry.sleeping ? "sleeping" : "closed", blocked: false, stopped: false });
  }
  ctx.methods.subscribeSessions((event) => observeSessionEvent(ctx, event));
}
