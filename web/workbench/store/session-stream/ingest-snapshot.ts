import { t } from "../../../i18n/assemble-i18n.ts";
import { clearSendProgressChecks } from "./clear-send-progress-checks.ts";
import type { StoreContext } from "../store-context-types.ts";
import type { SelectedSessionState } from "../store-types.ts";
import { normalizeSnapshot } from "../../payloads/normalize-snapshot.ts";
import { persistCurrentSession } from "../drafts/persist-current-session.ts";
import { replaceSession } from "../updates/replace-session.ts";
import { patchSession } from "../updates/patch-session.ts";
import { patch } from "../updates/patch.ts";
import { reconcileHistoryToolRuns } from "./reconcile-history-tool-runs.ts";
import { mergeLoadedHistory } from "./merge-loaded-history.ts";
import { mergeEntry } from "../updates/merge-entry.ts";
import { nativeFeedbackForSession } from "../native-actions/native-feedback-for-session.ts";
import { extensionUiRevision } from "../extension-ui/extension-ui-revision.ts";
import { restoreReturnedMessages } from "../drafts/restore-returned-messages.ts";
import { restoredOperations } from "../drafts/restored-operations.ts";
import { loadNativeCatalog } from "../native-actions/load-native-catalog.ts";
import { flushScroll } from "../drafts/flush-scroll.ts";
import { settleUnknownSend } from "../messages/settle-unknown-send.ts";
import { confirmUnknownSends } from "../messages/confirm-unknown-sends.ts";
import { rowStateOf } from "./row-state-of.ts";
import { loadTurnOutline } from "./load-turn-outline.ts";

/** Take a session snapshot as the page's base (a new stream starts the session state over). Throws on a malformed snapshot; false when it is older than the one held. */
export function ingestSnapshot(ctx: StoreContext, value: unknown, observation = false): boolean {
  let snapshot = normalizeSnapshot(value);
  if (!snapshot) throw new Error(t("stream.snapshot.invalid"));
  const { cachedDisplay } = ctx.state.session;
  const cached = !observation && cachedDisplay?.snapshot.streamId === snapshot.streamId ? cachedDisplay : null;
  const previous = ctx.state.session.snapshot;
  const changedStream = snapshot.streamId !== ctx.state.session.streamId;
  if (!changedStream && snapshot.sequence < ctx.state.session.lastSequence) return false;
  if (!observation) {
    ctx.historyRefresh = undefined;
    if (!changedStream || cached) snapshot = mergeLoadedHistory(previous ?? cached?.snapshot ?? null, snapshot);
  }
  const operation = snapshot.operation;
  if (changedStream) startStream(ctx, snapshot.streamId, operation?.requestIds ?? []);
  let operations = ctx.state.session.operations;
  const toolRuns = reconcileHistoryToolRuns(snapshot, ctx.state.session.toolRuns, ctx.state.selectedSessionId);
  let banner = ctx.state.session.banner;
  const heldMessages = ctx.state.session.localMessages;
  let localMessages = heldMessages;
  const streams = observation && !changedStream && operation ? ctx.state.session.streams : new Map();
  // Reuse the stage clock only when the new snapshot confirms the exact same point in the stream.
  const display = cached ?? ctx.state.session;
  const runStage = operation && operation.operationId === display.snapshot?.operation?.operationId && snapshot.sequence === display.lastSequence
    ? display.runStage : null;
  const completedRequests = new Set<string>();
  // An unknown send this snapshot lists was taken by the Gateway; settle it after the snapshot lands.
  const delivered = new Map<string, string | undefined>();
  for (const completion of snapshot.recentOperations) {
    if (!completion.operationId) continue;
    for (const requestId of completion.requestIds) {
      completedRequests.add(requestId);
      delivered.set(requestId, undefined);
    }
    operations = mergeEntry(operations, completion.operationId, { accepted: true, completion });
  }
  if (operation?.operationId) {
    const id = operation.operationId;
    operations = mergeEntry(operations, id, { accepted: true });
    for (const requestIdValue of operation.requestIds) {
      if (localMessages.get(requestIdValue)?.status === "unknown") delivered.set(requestIdValue, id);
      else if (localMessages.has(requestIdValue)) localMessages = mergeEntry(localMessages, requestIdValue, { status: "accepted", operationId: id });
    }
  }
  for (const [requestId, entry] of localMessages) {
    if (entry.status === "unknown") continue; // Settled by request identity below, with user feedback.
    const retired = entry.status === "accepted" && entry.operationId && entry.operationId !== operation?.operationId;
    if (retired || completedRequests.has(requestId)) {
      if (localMessages === heldMessages) localMessages = new Map(heldMessages);
      localMessages.delete(requestId);
    }
  }
  const transcriptChanged = changedStream || localMessages !== heldMessages || (previous && snapshot.sequence > previous.sequence);
  const transcriptRevision = ctx.state.session.transcriptRevision + (transcriptChanged ? 1 : 0);
  const cancelPending = banner?.kind === "cancel-pending" ? banner.operationId : undefined;
  if (cancelPending && snapshot.recentOperations.some((completion) => completion.operationId === cancelPending)) banner = null;
  const nativeFeedback = nativeFeedbackForSession(ctx, ctx.state.session.nativeFeedback).slice(-128);
  const sessionState = rowStateOf(snapshot.state);
  const selected = ctx.state.selectedSessionId;
  const routeSessionRow = selected ? ctx.state.sessions.get(selected) : undefined;
  const sessions = selected && routeSessionRow
    ? new Map(ctx.state.sessions).set(selected, { ...routeSessionRow, sessionId: selected, state: sessionState, compacting: sessionState === "running" && (snapshot.compacting === true || snapshot.operation?.kind === "compact") })
    : ctx.state.sessions;
  const historyPage = !changedStream && snapshot.historyBefore === previous?.historyBefore ? ctx.state.session.historyPage : { loading: false, error: "" };
  const turnOutline = snapshot.historyBefore === null ? null : cached ? cached.turnOutline : ctx.state.session.turnOutline;
  patch(ctx, { sessions, session: { ...ctx.state.session, snapshot, cachedDisplay: null, ...(cached ? { toolContents: cached.toolContents, extensionUiRender: cached.extensionUiRender } : {}), turnOutline, lastSequence: snapshot.sequence, streams, runStage, operations, toolRuns, localMessages, nativeFeedback, banner, transcriptRevision, historyPage, ...extensionUiOf(ctx, snapshot.extensionUi) } });
  // A wake or reconnect snapshot can settle an in-flight send before its HTTP reply.
  if (localMessages !== heldMessages) persistCurrentSession(ctx);
  for (const completion of snapshot.recentOperations) {
    restoreReturnedMessages(ctx, completion.operationId, completion.returnedMessages, ctx.state.selectedSessionId);
  }
  for (const [requestIdValue, operationId] of delivered) settleUnknownSend(ctx, requestIdValue, "accepted", operationId);
  confirmUnknownSends(ctx);
  if (changedStream && ctx.source) void loadNativeCatalog(ctx);
  if (!observation && snapshot.historyBefore) void loadTurnOutline(ctx, snapshot.sessionId, snapshot.historyThrough ?? null);
  return true;
}

/** The selected session's stream changed (first snapshot, sleep and wake, Gateway restart): start its state over, keeping what outlives a stream. */
function startStream(ctx: StoreContext, streamId: string, activeRequests: readonly string[]) {
  clearSendProgressChecks(ctx);
  const name = ctx.state.selectedSessionId;
  const wakeWaitingForSnapshot = name ? ctx.wakeRequests.get(name) : undefined;
  if (name && wakeWaitingForSnapshot && wakeWaitingForSnapshot !== streamId) ctx.wakeRequests.delete(name);
  flushScroll(ctx);
  persistCurrentSession(ctx);
  const connection = ctx.source ? "connected" : ctx.state.session.connection;
  // The selected draft's HTTP send can outlive the sleeping stream it started on.
  const previous = ctx.state.session;
  const sending = previous.pending.has("sending");
  replaceSession(ctx, streamId, sending ? { pending: new Set(["sending"]) } : null);
  const saved = ctx.state.selectedSessionId ? ctx.storage.sessionState(ctx.state.selectedSessionId) : null;
  // A send that woke the session can already be accepted by the new host. Only its snapshot can prove that.
  const localMessages = new Map([...previous.localMessages].filter(([id, receipt]) => receipt.status !== "accepted" || activeRequests.includes(id)));
  patchSession(ctx, { connection, localMessages, operations: restoredOperations(saved?.restoredQueueCounts ?? []) });
}

/** A full snapshot without a UI host also retires that host's render and revision; a held newer revision is kept. */
function extensionUiOf(ctx: StoreContext, incoming: SelectedSessionState["extensionUi"] | undefined): Partial<SelectedSessionState> {
  if (!incoming) return { extensionUi: null, extensionUiRender: null };
  const held = extensionUiRevision(ctx.state.session.extensionUi);
  return held === null || (extensionUiRevision(incoming) ?? -1) >= held ? { extensionUi: incoming } : {};
}
