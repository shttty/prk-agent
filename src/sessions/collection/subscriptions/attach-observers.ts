import type { SessionRuntime } from "../../runtime/runtime-types.ts";
import { log } from "../lifecycle/log-lifecycle.ts";
import type { SessionRecord } from "../collection-types.ts";
import { emit } from "./publish-lifecycle.ts";
import { detachObservers } from "./detach-observers.ts";
import { subscribe } from "./subscribe.ts";
import type { CollectionContext } from "../collection-state.ts";

export function attachObservers(ctx: CollectionContext, record: SessionRecord, session: SessionRuntime): void {
    detachObservers(ctx, record);
    if (record.tombstoned || ctx.closed) return;
    if (session.kernel) {
      try {
        // Lifecycle frame: memory ticks and namespace belong to the session's own host stream.
        let published = "";
        record.unsubscribeKernel = session.kernel.subscribe(({ state, kernelId, connectionStatus, lastOutcome }) => {
          const key = `${state}|${kernelId}|${connectionStatus}|${lastOutcome}`;
          if (record.tombstoned || ctx.closed || key === published) return;
          published = key;
          emit(ctx, "session_kernel", record, { kernel: { state, kernelId, connectionStatus, lastOutcome } });
        });
      } catch {
        log(record.sessionId, "kernel observer subscription failed");
      }
    }
    if (session.host) {
      const host = session.host;
      let attention: typeof host.attention;
      let compacting = host.compacting === true;
      const syncAttention = () => {
        const next = host.attention;
        if (attention && next && attention.blocked === next.blocked && attention.asking === next.asking
          && attention.stopped === next.stopped && attention.retryPending === next.retryPending && attention.background === next.background) return;
        attention = next;
        emit(ctx, "session_attention_changed", record, {
          blocked: next?.blocked === true, asking: next?.asking === true,
          stopped: next?.stopped === true, retryPending: next?.retryPending === true, background: next?.background === true,
        });
      };
      record.unsubscribeHost = host.subscribe((event) => {
        if (record.tombstoned || ctx.closed) return;
        if (event.type === "session_event" && event.details?.sdkType === "session_info_changed") emit(ctx, "session_renamed", record);
        if (event.type === "extension_ui" || event.type === "host_closed" || event.details?.attentionChanged === true
          || event.details?.terminals || event.details?.kernel) syncAttention();
        const compactingChanged = event.type === "state_changed" && typeof event.details?.compacting === "boolean";
        if (!(event.type === "state_changed" && event.details?.state) && !compactingChanged && event.type !== "host_closed") return;
        const state = host.state;
        const next = state === "running" || state === "cancel_requested" ? "running" : state;
        const nextCompacting = next === "running" && (compactingChanged ? event.details?.compacting === true : host.compacting === true);
        if (record.state !== next) {
          const completed = (record.state === "running" || record.state === "background") && next === "idle" && event.details?.completed === true;
          record.state = next;
          compacting = nextCompacting;
          if (next === "closed") record.tombstoned = true;
          emit(ctx, `session_${next}`, record, completed ? { completed: true } : nextCompacting ? { compacting: true } : undefined);
        } else if (next === "running" && compacting !== nextCompacting) {
          compacting = nextCompacting;
          emit(ctx, "session_running", record, { compacting: nextCompacting });
        }
        if (attention?.asking && event.details?.state) syncAttention();
      }).unsubscribe;
      syncAttention();
    }
  }
