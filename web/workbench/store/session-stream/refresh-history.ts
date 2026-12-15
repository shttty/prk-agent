import { t } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import { getJson } from "../requests/get-json.ts";
import { patchSession } from "../updates/patch-session.ts";
import { setBanner } from "../notices/set-banner.ts";
import { mergeLoadedHistory } from "./merge-loaded-history.ts";
import { reconcileHistoryToolRuns } from "./reconcile-history-tool-runs.ts";
import { validHistoryPage } from "./validate-history-page.ts";
import { loadTurnOutline } from "./load-turn-outline.ts";

/** Read the newest history up to `through` (the Gateway's boundary) and settle the message previews shown meanwhile. */
export async function refreshHistory(ctx: StoreContext, through: string | null) {
  const { snapshot, streamId } = ctx.state.session;
  if (!snapshot) return;
  const { sessionId } = snapshot;
  const selection = ctx.selectionToken;
  if (ctx.historyRefresh?.through === through && ctx.historyRefresh.streamId === streamId) return;
  if (snapshot.historyThrough === through) { ctx.historyRefresh = undefined; return; }
  const pending = { through, streamId };
  ctx.historyRefresh = pending;
  const current = () => !ctx.disposed && ctx.selectionToken === selection && ctx.historyRefresh === pending
    && ctx.state.session.streamId === streamId;
  // message_end appends an unindexed preview. This page settles only previews seen at the announced boundary.
  const previewCount = snapshot.messages.length - (snapshot.messageEntryIds?.length || 0);
  try {
    const url = `${ctx.apiRoot}/sessions/${encodeURIComponent(sessionId)}/history-page?${new URLSearchParams({ through: through ?? "" })}`;
    const page = await getJson(url);
    const latest = ctx.state.session.snapshot;
    if (!current() || !latest) return;
    if (!validHistoryPage(page)) throw new Error(t("stream.refresh.invalid"));
    const anchored = mergeLoadedHistory(latest, { ...latest, ...page, historyThrough: through });
    const newerPreviews = latest.messages.slice((latest.messageEntryIds?.length || 0) + previewCount);
    const merged = newerPreviews.length ? { ...anchored, messages: [...anchored.messages, ...newerPreviews] } : anchored;
    patchSession(ctx, {
      snapshot: merged,
      toolRuns: reconcileHistoryToolRuns(merged, ctx.state.session.toolRuns, sessionId),
      transcriptRevision: ctx.state.session.transcriptRevision + 1,
      ...(merged.historyBefore === latest.historyBefore ? {} : { historyPage: { loading: false, error: "" } }),
      ...(merged.historyBefore === null ? { turnOutline: null } : {}),
    });
    if (merged.historyBefore) void loadTurnOutline(ctx, sessionId, through);
  } catch (error) {
    if (current()) setBanner(ctx, error instanceof Error ? error.message : t("stream.refresh.failed"), "error");
  } finally {
    if (ctx.historyRefresh === pending) ctx.historyRefresh = undefined;
  }
}
