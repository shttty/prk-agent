import type { OperationCompletionObserver } from "../../sessions/host/host-types.ts";
import type { HostContext } from "../host/host-state.ts";
import { publishSubscriptionChange } from "./publish-subscription-change.ts";
import { readDerivedSession } from "../../sessions/derivation/read-derived-session.ts";

export function observeOperationCompletion(ctx: HostContext, sessionId: string, completion: Parameters<OperationCompletionObserver>[0],
  _interruption: Parameters<OperationCompletionObserver>[1], { skipOwnerIdle }: { skipOwnerIdle?: boolean } = {}): void {
  const observed = ctx.subscriptions.observed.get(sessionId);
  if (observed?.state !== "running" || ctx.subscriptions.archiving.has(sessionId)) return;
  const host = ctx.host.collection.get(sessionId)?.host;
  if (host?.state !== "idle") return;
  observed.state = "idle";
  if (completion.kind === "compact" || host.attention?.retryPending || host.attention?.stopped) return;
  const entry = skipOwnerIdle ? ctx.host.history.get(sessionId) : undefined;
  const owner = entry && readDerivedSession(entry.manager, ctx.derivation.derivationSchemas)?.owner;
  const outcome = completion.status === "failed" ? "unknown" : completion.status;
  void publishSubscriptionChange(ctx, sessionId, { event: "idle", previousState: "running", state: "idle", outcome }, owner ? new Set([owner]) : undefined);
}
