import { t } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import { selectSession } from "../selection/select-session.ts";
import { executeNativeAction } from "./execute-native-action.ts";
import { setNotice } from "../notices/set-notice.ts";

export function reloadSession(ctx: StoreContext, sessionId: string, warn: (text: string | null) => void) {
  if (ctx.pendingReload?.sessionId === sessionId) return;
  warn(null);
  if (ctx.disposed || !ctx.state.sessions.has(sessionId)) return warn(t("nativeActions.reload.unavailable"));
  if (ctx.state.selectedSessionId === sessionId && ctx.state.session.connection === "connected") {
    return sendReload(ctx.selectionToken);
  }
  // For a live row selectSession binds the stream synchronously. Do not await across a selection change.
  if (ctx.state.selectedSessionId !== sessionId) void selectSession(ctx, sessionId);
  if (ctx.state.selectedSessionId !== sessionId || !ctx.source || ctx.state.session.connection !== "connecting") return warn(t("nativeActions.reload.connectionFailed"));
  const token = ctx.selectionToken;
  ctx.pendingReload = { sessionId, finish };

  function finish(accepted: boolean) {
    delete ctx.pendingReload;
    const { selectedSessionId, sessions, session } = ctx.state;
    if (token !== ctx.selectionToken || selectedSessionId !== sessionId) return warn(t("nativeActions.reload.switched"));
    if (ctx.disposed || !sessions.has(sessionId)) return warn(t("nativeActions.reload.unavailable"));
    if (!accepted || session.connection !== "connected" || session.snapshot?.sessionId !== sessionId) return warn(t("nativeActions.reload.connectionFailed"));
    if (session.snapshot.state !== "idle" || session.pending.has("nativeActionPending")) return warn(t("nativeActions.reload.busy"));
    sendReload(token);
  }

  function sendReload(token: number) {
    const streamId = ctx.state.session.streamId;
    void executeNativeAction(ctx, "reload", {}, { transcript: false }).then((ok) => {
      if (ctx.disposed || token !== ctx.selectionToken || ctx.state.selectedSessionId !== sessionId) return;
      // Reload can publish the replacement stream before its HTTP reply. Native feedback is scoped to the old stream.
      if (streamId !== ctx.state.session.streamId) {
        if (ok) setNotice(ctx, t("nativeActions.result.reload"));
        else warn(t("nativeActions.reload.failed"));
      }
    });
  }
}
