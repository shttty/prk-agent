import type { StoreContext } from "../store-context-types.ts";
import { confirmUnknownSend } from "./confirm-unknown-send.ts";
import { sendMessage } from "./send-message.ts";
import { setNotice } from "../notices/set-notice.ts";

export async function resendLocalMessage(ctx: StoreContext, requestId: string) {
  const token = ctx.selectionToken;
  const entry = ctx.state.session.localMessages.get(requestId);
  if (!entry?.optimistic || entry.unconfirmable || ctx.state.session.pending.has("sending")) return;
  if (entry.status === "unknown") {
    const status = await confirmUnknownSend(ctx, requestId).catch(() => null);
    if (ctx.disposed || ctx.selectionToken !== token) return;
    if (!status) { setNotice(ctx, "暂时无法确认是否送达。", "warning"); return; }
    if (status !== "refused") return;
  }
  if (ctx.state.session.localMessages.get(requestId)?.status !== "failed") return;
  await sendMessage(ctx, entry.text, ctx.state.queue, entry.optimistic, requestId);
}
