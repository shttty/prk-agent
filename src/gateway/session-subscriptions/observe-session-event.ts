import type { HostContext } from "../host/host-state.ts";
import type { GatewayCollectionEvent } from "../instance-environments/environment-types.ts";
import { publishSubscriptionChange } from "./publish-subscription-change.ts";
import { boundNotificationText } from "./bound-notification-text.ts";

export function observeSessionEvent(ctx: HostContext, event: GatewayCollectionEvent): void {
  if (!("sessionId" in event) || event.sessionId === undefined || ctx.lifecycle.closing) return;
  const id = event.sessionId;
  const observed = ctx.subscriptions.observed.get(id);
  if (!observed || ctx.subscriptions.archiving.has(id)) return;
  switch (event.type) {
    case "session_attention_changed": {
      const runtime = ctx.host.collection.get(id);
      const next = runtime?.host.attention;
      const blocked = next?.blocked === true;
      const stopped = next?.stopped === true;
      const newlyBlocked = !observed.blocked && blocked;
      const newlyStopped = !observed.stopped && stopped;
      observed.blocked = blocked;
      observed.stopped = stopped;
      if (newlyBlocked) {
        const summary = runtime?.extensionUi.userWaitSummary();
        void publishSubscriptionChange(ctx, id, { event: "blocked", state: observed.state, asking: next?.asking === true,
          ...(summary && { waitSummary: boundNotificationText(summary, 300) }) });
      }
      if (newlyStopped) {
        const failure = runtime?.host.getSnapshot(false).recentOperations?.findLast(({ status }) => status === "failed");
        void publishSubscriptionChange(ctx, id, { event: "stopped", state: observed.state,
          ...(failure?.error && { error: boundNotificationText(failure.error, 500) }) });
      }
      break;
    }
    case "session_starting":
      Object.assign(observed, { state: "starting", blocked: false, stopped: false });
      break;
    case "session_running":
      observed.state = "running";
      break;
    case "session_background":
      observed.state = "background";
      break;
    case "session_idle":
      // onSessionIdle owns both active-to-idle edges and carries their authoritative operation settlement, if any.
      if (observed.state !== "running" && observed.state !== "background") observed.state = "idle";
      break;
    case "session_awake":
    case "session_recovered":
      observed.state = ctx.host.history.get(id)?.sleeping ? "sleeping" : ctx.host.collection.stateOf(id) ?? "idle";
      break;
    case "session_sleeping":
    case "session_recovery_failed":
      Object.assign(observed, { state: event.type === "session_sleeping" ? "sleeping" : "unavailable", blocked: false, stopped: false });
      break;
  }
}
