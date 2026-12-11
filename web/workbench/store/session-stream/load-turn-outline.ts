import type { StoreContext } from "../store-context-types.ts";
import { getJson } from "../requests/get-json.ts";
import { patchSession } from "../updates/patch-session.ts";
import { validTurnOutline } from "./validate-turn-outline.ts";

/** Read the lightweight turn outline for a session with unloaded earlier history; fails quietly to loaded-turn fallback. */
export async function loadTurnOutline(ctx: StoreContext, sessionId: string, expectedThrough: string | null): Promise<void> {
  const { streamId, turnOutline } = ctx.state.session;
  const selectionToken = ctx.selectionToken;
  if (!sessionId || ctx.disposed) return;
  if (turnOutline && turnOutline.historyThrough === expectedThrough) return;
  if (ctx.turnOutlineRequest?.sessionId === sessionId && ctx.turnOutlineRequest.through === expectedThrough) return;
  const pending = { sessionId, through: expectedThrough };
  ctx.turnOutlineRequest = pending;
  const current = () => !ctx.disposed && ctx.selectionToken === selectionToken
    && ctx.state.selectedSessionId === sessionId && ctx.state.session.streamId === streamId;
  try {
    const value = await getJson(`${ctx.apiRoot}/sessions/${encodeURIComponent(sessionId)}/turn-outline`);
    if (!current() || !validTurnOutline(value)) return;
    if (ctx.state.session.snapshot?.historyBefore === null) return;
    patchSession(ctx, { turnOutline: value });
  } catch {
    // Non-blocking enhancement: fall back to loaded turns if the outline endpoint is unavailable.
  } finally {
    if (ctx.turnOutlineRequest === pending) ctx.turnOutlineRequest = undefined;
  }
}
