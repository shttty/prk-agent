import { t } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import { getJson } from "../requests/get-json.ts";
import { patchSession } from "../updates/patch-session.ts";
import { reconcileHistoryToolRuns } from "./reconcile-history-tool-runs.ts";
import { validHistoryPage } from "./validate-history-page.ts";

/** Backfill earlier history pages back through `targetEntryId`, honoring byte-budgeted chunks and user cancellation. */
export async function loadHistoryThrough(ctx: StoreContext, targetEntryId: string, isCancelled?: () => boolean, messageAnchor = false): Promise<boolean> {
  const sessionId = ctx.state.selectedSessionId;
  const streamId = ctx.state.session.streamId;
  const selectionToken = ctx.selectionToken;
  if (!sessionId || !targetEntryId) return false;
  const sameSession = () => !ctx.disposed && ctx.selectionToken === selectionToken
    && ctx.state.selectedSessionId === sessionId && ctx.state.session.streamId === streamId;
  const initial = ctx.state.session.snapshot;
  if (!initial) return false;
  if (initial.messageEntryIds?.includes(targetEntryId)) return true;
  if (!initial.historyBefore) return false;
  patchSession(ctx, { historyPage: { loading: true, error: "" } });
  try {
    while (sameSession() && !isCancelled?.()) {
      const snap = ctx.state.session.snapshot;
      if (!snap) return false;
      if (snap.messageEntryIds?.includes(targetEntryId)) {
        patchSession(ctx, { historyPage: { loading: false, error: "" } });
        return true;
      }
      const before = snap.historyBefore;
      if (!before) {
        patchSession(ctx, { historyPage: { loading: false, error: "" } });
        return false;
      }
      // throughEntryId only accepts turn starts. Quoted assistant entries can be inside a turn.
      const query = new URLSearchParams(messageAnchor ? { before } : { before, throughEntryId: targetEntryId });
      const page = await getJson(`${ctx.apiRoot}/sessions/${encodeURIComponent(sessionId)}/history-page?${query}`);
      if (!sameSession() || isCancelled?.()) {
        if (sameSession()) patchSession(ctx, { historyPage: { loading: false, error: "" } });
        return false;
      }
      const latest = ctx.state.session.snapshot;
      if (!latest) return false;
      if (latest.messageEntryIds?.includes(targetEntryId)) {
        patchSession(ctx, { historyPage: { loading: false, error: "" } });
        return true;
      }
      if (latest.historyBefore !== before) continue;
      if (!validHistoryPage(page)) throw new Error(t("stream.history.invalidThrough"));
      const ids = new Set(latest.messageEntryIds);
      if (page.messageEntryIds.some((id) => ids.has(id)) || page.historyBefore === before) {
        throw new Error(t("stream.history.boundaryThrough"));
      }
      const merged = {
        ...latest,
        messages: [...page.messages, ...latest.messages],
        messageEntryIds: [...page.messageEntryIds, ...(latest.messageEntryIds ?? [])],
        historyBefore: page.historyBefore,
        historyForkBefore: page.historyForkBefore,
      };
      const reached = merged.messageEntryIds.includes(targetEntryId);
      const more = !reached && Boolean(merged.historyBefore);
      patchSession(ctx, {
        snapshot: merged,
        toolRuns: reconcileHistoryToolRuns(merged, ctx.state.session.toolRuns, sessionId),
        historyPage: { loading: more, error: "" },
        historyPageRevision: ctx.state.session.historyPageRevision + 1,
        ...(merged.historyBefore === null ? { turnOutline: null } : {}),
      });
      if (reached) return true;
      if (!merged.historyBefore) return false;
    }
    if (sameSession()) patchSession(ctx, { historyPage: { loading: false, error: "" } });
    return false;
  } catch (error) {
    if (sameSession()) {
      patchSession(ctx, { historyPage: { loading: false, error: error instanceof Error ? error.message : t("stream.history.throughFailed") } });
    }
    return false;
  }
}
