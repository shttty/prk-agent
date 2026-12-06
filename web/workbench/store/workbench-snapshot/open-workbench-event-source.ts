import type { StoreContext } from "../store-context-types.ts";
import { handleCollectionEvent } from "./handle-collection-event.ts";
import { persistCurrentSession } from "../drafts/persist-current-session.ts";
import { applyWorkbenchSnapshot } from "./apply-workbench-snapshot.ts";
import { restoreSelection } from "./restore-selection.ts";
import { parseEvent } from "../../payloads/parse-event.ts";
import { selectSession } from "../selection/select-session.ts";
import { setError } from "../notices/set-error.ts";
import { setBanner } from "../notices/set-banner.ts";
import { patch } from "../updates/patch.ts";
import { errorMessage } from "../requests/error-message.ts";
import { deferConnectionBanner } from "../lifecycle/defer-connection-banner.ts";
import { settleResumeGrace } from "../lifecycle/settle-resume-grace.ts";
import { watchEventSource } from "../observation/watch-event-source.ts";
import { closeWorkbenchEventSource } from "./close-workbench-event-source.ts";

/** The collection subscription's first snapshot is the workbench base; later snapshots (reconnects) re-base it. */
export function openWorkbenchEventSource(ctx: StoreContext) {
  if (typeof globalThis.EventSource !== "function" || ctx.workbenchSource) return;
  const current = new EventSource(`${ctx.apiRoot}/sessions/events`);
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
      if (first && !ctx.state.selectedSessionId) { restoreSelection(ctx); return; }
      const name = ctx.state.selectedSessionId;
      const sessionRow = name ? ctx.state.sessions.get(name) : undefined;
      const heldState = ctx.state.session.snapshot?.state;
      const recovered = (heldState === "closed" || heldState === "unavailable") && sessionRow && !["closed", "closing", "unavailable"].includes(sessionRow.state);
      if (name && recovered) void selectSession(ctx, name);
    } catch (error) { setError(ctx, error instanceof Error ? error.message : "工作台快照格式无效。"); }
  });
  current.addEventListener("collection", (event) => { handleCollectionEvent(ctx, current, event); });
  const disconnected = "会话列表连接已断开，正在重连。";
  const failed = "会话列表连接失败。";
  current.onopen = () => {
    if (ctx.workbenchSource !== current) return;
    patch(ctx, { workbenchLinked: true });
    if (ctx.state.session.banner?.connection === "workbench") setBanner(ctx, null);
    settleResumeGrace(ctx);
  };
  current.onerror = (event) => {
    if (ctx.workbenchSource !== current) return;
    // Pages waiting on Gateway progress (environment deploys) stop trusting it at once; reconnecting never resumes them.
    noteLinkLoss(ctx);
    if (event instanceof MessageEvent && typeof event.data === "string") {
      // The Gateway refused the subscription before its first snapshot; the stream has ended.
      closeWorkbenchEventSource(ctx);
      settleResumeGrace(ctx, true);
      const message = errorMessage(parseEvent(event), 503);
      if (ctx.state.service === "ready") setBanner(ctx, failed, "error", { connection: "workbench" });
      else patch(ctx, { service: "error", session: { ...ctx.state.session, error: message } });
      return;
    }
    const closed = current.readyState === EventSource.CLOSED;
    const banner = { connection: "workbench" as const, text: closed ? failed : disconnected, tone: closed ? "error" as const : "warning" as const };
    if (!deferConnectionBanner(ctx, banner)) setBanner(ctx, banner.text, banner.tone, { connection: "workbench" });
  };
}

function noteLinkLoss(ctx: StoreContext): void {
  patch(ctx, { workbenchLinkLosses: ctx.state.workbenchLinkLosses + 1, workbenchLinked: false });
}
