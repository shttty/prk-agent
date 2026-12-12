import type { SessionIdleObserver } from "../../sessions/host/host-types.ts";
import type { HostContext } from "../host/host-state.ts";
import { publishSubscriptionChange } from "./publish-subscription-change.ts";
import { readDerivedSession } from "../../sessions/derivation/read-derived-session.ts";

export function observeSessionIdle(ctx: HostContext, sessionId: string, previousState: Parameters<SessionIdleObserver>[0],
  settlement: Parameters<SessionIdleObserver>[1], derived: boolean): void {
  if (ctx.lifecycle.closing || ctx.subscriptions.archiving.has(sessionId)) return;
  const observed = ctx.subscriptions.observed.get(sessionId);
  const subscribed = observed?.state === previousState;
  if (subscribed) observed.state = "idle";
  if (settlement === "notification") return;
  const { completion, interruption } = settlement ?? {};
  const attention = ctx.host.collection.get(sessionId)?.host.attention;
  if (completion?.kind === "compact" || attention?.retryPending || attention?.stopped) return;
  const claimed = derived && completion && ctx.derivation.derivation.notifyIdleWithoutResult(sessionId, previousState, completion, interruption);
  if (!subscribed) return;
  const entry = claimed ? ctx.host.history.get(sessionId) : undefined;
  const owner = entry && readDerivedSession(entry.manager, ctx.derivation.derivationSchemas)?.owner;
  const outcome = completion?.status === "failed" ? "unknown" : completion?.status ?? "unknown";
  void publishSubscriptionChange(ctx, sessionId, { event: "idle", previousState, state: "idle", outcome }, owner ? new Set([owner]) : undefined);
}
