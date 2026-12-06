import type { StoreContext } from "../store-context-types.ts";
import { hostState } from "../selection/host-state.ts";
import { patchSession } from "../updates/patch-session.ts";
import { reconnect } from "../session-stream/reconnect.ts";
import { settleResumeGrace } from "./settle-resume-grace.ts";

const STALE_BACKGROUND_MS = 10_000;
const RESUME_BANNER_GRACE_MS = 1_500;

export type ConnectionResumeOptions = { refreshOpen?: boolean; now?: number; graceMs?: number };

function fallbackBanner(ctx: StoreContext) {
  const name = ctx.state.selectedSessionId;
  const needsSession = name !== null && !(hostState(ctx) === "closed" && ctx.state.sessions.get(name)?.state === "closed");
  if (needsSession && ctx.state.session.connection !== "connected") {
    const closed = !ctx.source || ctx.source.readyState === EventSource.CLOSED;
    return { connection: "session" as const, text: closed ? "连接失败，请重试。" : "连接中断，正在重连。", tone: "warning" as const };
  }
  if (!ctx.workbenchSource || ctx.workbenchSource.readyState !== EventSource.OPEN) {
    const closed = !ctx.workbenchSource || ctx.workbenchSource.readyState === EventSource.CLOSED;
    return { connection: "workbench" as const, text: closed ? "会话列表连接失败。" : "会话列表连接已断开，正在重连。", tone: closed ? "error" as const : "warning" as const };
  }
  return null;
}

/** Tracks background time and silently force-reconnects on return (reopening stale OPEN streams after long backgrounding). */
export function handleConnectionResume(ctx: StoreContext, options?: ConnectionResumeOptions) {
  if (ctx.disposed) return;
  const now = options?.now ?? Date.now();
  if (globalThis.document?.visibilityState === "hidden") {
    if (ctx.hiddenAt === null) ctx.hiddenAt = now;
    return;
  }
  const awayMs = ctx.hiddenAt !== null ? Math.max(0, now - ctx.hiddenAt) : 0;
  ctx.hiddenAt = null;
  if (typeof globalThis.EventSource !== "function") return;
  const reopenOpen = options?.refreshOpen === true || awayMs >= STALE_BACKGROUND_MS;
  const name = ctx.state.selectedSessionId;
  const needsSession = name !== null && !(hostState(ctx) === "closed" && ctx.state.sessions.get(name)?.state === "closed");
  const workbenchNeedsReopen = !ctx.workbenchSource || (reopenOpen ? true : ctx.workbenchSource.readyState !== EventSource.OPEN);
  const sessionNeedsReopen = needsSession && (!ctx.source || (reopenOpen ? true : ctx.source.readyState !== EventSource.OPEN));
  if (!workbenchNeedsReopen && !sessionNeedsReopen) {
    settleResumeGrace(ctx, true);
    return;
  }
  clearTimeout(ctx.resumeBannerTimer);
  if (ctx.state.session.banner?.connection) patchSession(ctx, { banner: null });
  ctx.resumeBannerTimer = setTimeout(() => {
    ctx.resumeBannerTimer = undefined;
    if (ctx.disposed) return;
    const pending = ctx.deferredConnectionBanner ?? fallbackBanner(ctx);
    ctx.deferredConnectionBanner = null;
    if (pending && (!ctx.state.session.banner || ctx.state.session.banner.connection)) {
      patchSession(ctx, { banner: pending });
    }
  }, options?.graceMs ?? RESUME_BANNER_GRACE_MS);
  void reconnect(ctx, { force: true, reopenOpen });
}
