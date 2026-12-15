import type { StoreContext } from "../store-context-types.ts";
import { hostState } from "../selection/host-state.ts";
import { patchSession } from "../updates/patch-session.ts";

const CONNECTION_GRACE_MS = 3_000;

function lostConnectionBanner(ctx: StoreContext) {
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

/** (Re)starts the window in which dropped streams reconnect silently; when it ends, whatever is still down gets its banner. */
export function startConnectionGrace(ctx: StoreContext, graceMs = CONNECTION_GRACE_MS): void {
  clearTimeout(ctx.connectionGraceTimer);
  ctx.connectionGraceTimer = setTimeout(() => {
    ctx.connectionGraceTimer = undefined;
    if (ctx.disposed) return;
    const banner = lostConnectionBanner(ctx);
    if (banner && (!ctx.state.session.banner || ctx.state.session.banner.connection)) patchSession(ctx, { banner });
  }, graceMs);
}
