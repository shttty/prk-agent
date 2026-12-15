import { t } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import { patchSession } from "../updates/patch-session.ts";
import { withPending } from "../updates/with-pending.ts";
import { loadNativeCatalog } from "../native-actions/load-native-catalog.ts";
import { handleSsePayload } from "./handle-sse-payload.ts";
import { parseEvent } from "../../payloads/parse-event.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { hostState } from "../selection/host-state.ts";
import { closeEventSource } from "./close-event-source.ts";
import { wireText } from "../../payloads/wire-text.ts";
import { deferConnectionBanner } from "../lifecycle/defer-connection-banner.ts";
import { settleConnectionGrace } from "../lifecycle/settle-connection-grace.ts";
import { watchEventSource } from "../observation/watch-event-source.ts";
import { scheduleReconnect } from "../lifecycle/schedule-reconnect.ts";
import { closeObservedEventSource } from "../observation/close-observed-event-source.ts";

/**
 * Subscribe to the selected session (read only). Each connection's first snapshot is the base (ORD-5); the first one
 * of this selection also settles what the cached row could not know: a closed session is not watched. A sleeping
 * session stays asleep (watching it starts nothing). A refusal arrives as an `error` frame before any snapshot and ends
 * the stream.
 */
export function openEventSource(ctx: StoreContext, name: string, token: number, refreshCatalog = false) {
  if (typeof globalThis.EventSource !== "function") {
    patchSession(ctx, { connection: "disconnected", banner: { text: t("stream.connection.unsupported"), tone: "error" } });
    return;
  }
  const current = new EventSource(`${ctx.apiRoot}/sessions/${encodeURIComponent(name)}/events`);
  ctx.source = current;
  const isCurrent = () => token === ctx.selectionToken && ctx.source === current && ctx.state.selectedSessionId === name;
  watchEventSource(current, ["snapshot", "host", "message"], () => {
    if (!isCurrent()) return;
    closeEventSource(ctx);
    patchSession(ctx, { connection: "connecting", pending: withPending(ctx.state.session.pending, "reconnecting", true) });
    openEventSource(ctx, name, token, true);
  });
  const settleReconnecting = () => {
    patchSession(ctx, { connection: "connected", pending: withPending(ctx.state.session.pending, "reconnecting", false) });
    settleConnectionGrace(ctx);
  };
  let based = false;
  let reopened = refreshCatalog;
  current.addEventListener("open", () => {
    if (!isCurrent()) return;
    reopened ||= based;
    if (based) settleReconnecting();
  });
  const snapshotHandler = (event: Event) => {
    if (!isCurrent()) return;
    const streamId = ctx.state.session.streamId;
    let accepted = false;
    try {
      const ingested = handleSsePayload(ctx, parseEvent(event));
      settleReconnecting();
      accepted = ingested;
    } finally {
      if (isCurrent()) ctx.pendingReload?.finish(accepted);
    }
    // A new stream reloads the catalog while ingesting; a same-stream reconnect may have missed catalog changes.
    if (reopened && streamId !== null && streamId === ctx.state.session.streamId) void loadNativeCatalog(ctx, name, token);
    reopened = false;
    if (based) return;
    based = true;
    if (hostState(ctx) === "closed") {
      closeEventSource(ctx);
      patchSession(ctx, { connection: "disconnected", banner: null });
    }
  };
  const hostHandler = (event: Event) => { if (isCurrent()) handleSsePayload(ctx, parseEvent(event)); };
  current.addEventListener("snapshot", snapshotHandler);
  current.addEventListener("host", hostHandler);
  current.onmessage = hostHandler;
  current.onerror = (event) => {
    if (!isCurrent()) return;
    ctx.pendingReload?.finish(false);
    if (event instanceof MessageEvent && typeof event.data === "string") {
      const body = parseEvent(event);
      closeEventSource(ctx);
      settleConnectionGrace(ctx, true);
      patchSession(ctx, { cachedDisplay: null, connection: "disconnected", error: wireText(body, t("requests.error.http", { status: 503 })), banner: { text: t("stream.connection.failed"), tone: "error", ...(isRecord(body) && typeof body.code === "string" ? { code: body.code } : {}) }, pending: withPending(ctx.state.session.pending, "reconnecting", false) });
      return;
    }
    // Stop the browser's own retry (fixed interval, and none at all after a non-SSE reply such as a proxy's 502);
    // the shared backoff reopens the stream.
    closeObservedEventSource(current);
    deferConnectionBanner(ctx);
    patchSession(ctx, { connection: "connecting", pending: withPending(ctx.state.session.pending, "reconnecting", true) });
    scheduleReconnect(ctx);
  };
}
