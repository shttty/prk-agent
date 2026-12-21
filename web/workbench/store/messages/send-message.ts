import type { StoreContext } from "../store-context-types.ts";
import { t } from "../../../i18n/assemble-i18n.ts";
import type { SendOptions, SendQueue } from "./message-types.ts";
import { hostState } from "../selection/host-state.ts";
import { patchSession } from "../updates/patch-session.ts";
import { withPending } from "../updates/with-pending.ts";
import { reconnect } from "../session-stream/reconnect.ts";
import { admitMessage } from "./admit-message.ts";
import { messageRoute } from "./message-route.ts";
import { closeEventSource } from "../session-stream/close-event-source.ts";
import { selectSession } from "../selection/select-session.ts";
import { setError } from "../notices/set-error.ts";
import { setNotice } from "../notices/set-notice.ts";

/** Send `text` to the selected session; the second argument is the queue mode or the whole option set. */
export async function sendMessage(ctx: StoreContext, text: string, queueOrOptions: SendQueue | SendOptions = ctx.state.queue, options: SendOptions = {}, retryOf?: string): Promise<boolean> {
  const name = ctx.state.selectedSessionId;
  if (ctx.state.session.pending.has("sending") || ctx.disposed || !name) return false;
  const token = ctx.selectionToken;
  const draft = ctx.draftRevision;
  const captured = typeof queueOrOptions === "string" ? options : queueOrOptions;
  const sendOptions = { ...captured, attachments: captured.attachments || ctx.state.attachments, references: captured.references || ctx.state.references };
  if (!text.trim() && !sendOptions.attachments.length && !sendOptions.references.some(({ note }) => note?.trim())) return false;
  if (sendOptions.attachments.some(({ path }) => path === undefined)) {
    setNotice(ctx, t("send.uploadsPending"), "warning");
    return false;
  }
  const queue = typeof queueOrOptions === "string" ? queueOrOptions : captured.queue || ctx.state.queue;
  const matches = () => !ctx.disposed && token === ctx.selectionToken && ctx.state.selectedSessionId === name;
  // No runtime (closed sessionRow, or an unavailable session), or a sessionRow whose kernel can no longer execute: the
  // Gateway starts a new runtime for this message. Post it directly, then attach a fresh stream to the new runtime.
  const route = messageRoute(ctx.state);
  const restarts = route === "restart" || ["failed", "unavailable"].includes(ctx.state.session.snapshot?.kernel?.state ?? "");
  const rowState = ctx.state.sessions.get(name)?.state;
  const waking = hostState(ctx) === "sleeping" || rowState === "waking" || rowState === "starting";
  patchSession(ctx, { restoredDraft: null, pending: withPending(ctx.state.session.pending, "sending", true) });
  try {
    if (route === "waiting") {
      // Without a live stream there is no current base to send against: reopen an ended stream, keep the draft.
      void reconnect(ctx);
      setError(ctx, t("send.linkNotRestored"));
      return false;
    }
    if (!matches()) return false;
    const admitted = await admitMessage(ctx, text, queue, sendOptions, matches, draft, restarts || waking ? 30_000 : 15_000, retryOf);
    if (admitted && restarts && matches()) {
      closeEventSource(ctx);
      void selectSession(ctx, name);
    }
    return admitted;
  } finally {
    if (matches()) patchSession(ctx, { pending: withPending(ctx.state.session.pending, "sending", false) });
  }
}
