import { t } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import { handleCollectionEvent } from "./handle-collection-event.ts";
import { persistCurrentSession } from "../drafts/persist-current-session.ts";
import { applyWorkbenchSnapshot } from "./apply-workbench-snapshot.ts";
import { loadModelCatalog } from "./load-model-catalog.ts";
import { restoreSelection } from "./restore-selection.ts";
import { parseEvent } from "../../payloads/parse-event.ts";
import { selectSession } from "../selection/select-session.ts";
import { setError } from "../notices/set-error.ts";
import { patch } from "../updates/patch.ts";
import { wireText } from "../../payloads/wire-text.ts";
import { deferConnectionBanner } from "../lifecycle/defer-connection-banner.ts";
import { settleConnectionGrace } from "../lifecycle/settle-connection-grace.ts";
import { watchEventSource } from "../observation/watch-event-source.ts";
import { closeWorkbenchEventSource } from "./close-workbench-event-source.ts";
import { scheduleReconnect } from "../lifecycle/schedule-reconnect.ts";
import { closeObservedEventSource } from "../observation/close-observed-event-source.ts";

/** The collection subscription's first snapshot is the workbench base; later snapshots (reconnects) re-base it. */
export function openWorkbenchEventSource(ctx: StoreContext) {
  if (typeof globalThis.EventSource !== "function" || ctx.workbenchSource) return;
  const current = new EventSource(`${ctx.apiRoot}/sessions/events`);
  // onopen marks the link healthy before the first snapshot arrives.
  let reloadCatalog = !ctx.state.workbenchLinked && ctx.state.workbenchLinkLosses > 0;
  ctx.workbenchSource = current;
  watchEventSource(current, ["snapshot", "collection", "message"], () => {
    if (ctx.workbenchSource !== current) return;
    closeWorkbenchEventSource(ctx);
    if (ctx.state.workbenchLinked) noteLinkLoss(ctx);
    openWorkbenchEventSource(ctx);
  });
  current.addEventListener("snapshot", (event) => {
    if (ctx.workbenchSource !== current) return;
    try {
      const first = ctx.state.service !== "ready";
      persistCurrentSession(ctx);
      applyWorkbenchSnapshot(ctx, parseEvent(event), true);
      if (reloadCatalog) {
        reloadCatalog = false;
        void loadModelCatalog(ctx);
      }
      if (first && !ctx.state.selectedSessionId) { restoreSelection(ctx); return; }
      const name = ctx.state.selectedSessionId;
      const sessionRow = name ? ctx.state.sessions.get(name) : undefined;
      const heldState = ctx.state.session.snapshot?.state;
      const recovered = (heldState === "closed" || heldState === "unavailable") && sessionRow && !["closed", "closing", "unavailable"].includes(sessionRow.state);
      if (name && recovered) void selectSession(ctx, name);
    } catch (error) { setError(ctx, error instanceof Error ? error.message : t("workbench.snapshot.invalid")); }
  });
  current.addEventListener("collection", (event) => { handleCollectionEvent(ctx, current, event); });
  current.onopen = () => {
    if (ctx.workbenchSource !== current) return;
    patch(ctx, { workbenchLinked: true });
    settleConnectionGrace(ctx);
  };
  current.onerror = (event) => {
    if (ctx.workbenchSource !== current) return;
    // Pages waiting on Gateway progress (environment deploys) stop trusting it at once; reconnecting never resumes them.
    noteLinkLoss(ctx);
    if (event instanceof MessageEvent && typeof event.data === "string") {
      // The Gateway refused the subscription before its first snapshot; the stream has ended.
      closeWorkbenchEventSource(ctx);
      settleConnectionGrace(ctx, true);
      const message = wireText(parseEvent(event), t("requests.error.http", { status: 503 }));
      if (ctx.state.service === "ready") patch(ctx, { linkLost: "workbench" });
      else patch(ctx, { service: "error", session: { ...ctx.state.session, error: message } });
      return;
    }
    closeObservedEventSource(current);
    deferConnectionBanner(ctx);
    scheduleReconnect(ctx);
  };
}

function noteLinkLoss(ctx: StoreContext): void {
  patch(ctx, { workbenchLinkLosses: ctx.state.workbenchLinkLosses + 1, workbenchLinked: false });
}
