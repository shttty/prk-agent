import type { StoreContext } from "../store-context-types.ts";
import { confirmUnknownSend } from "./confirm-unknown-send.ts";
import { setNotice } from "../notices/set-notice.ts";
import { patch } from "../updates/patch.ts";
import { persistCurrentSession } from "../drafts/persist-current-session.ts";

export async function editLocalMessage(ctx: StoreContext, requestId: string) {
  const token = ctx.selectionToken;
  const entry = ctx.state.session.localMessages.get(requestId);
  if (!entry?.optimistic || (entry.status !== "failed" && entry.status !== "unknown")) return;
  if (entry.status === "unknown" && !entry.unconfirmable) {
    const status = await confirmUnknownSend(ctx, requestId).catch(() => null);
    if (ctx.disposed || ctx.selectionToken !== token) return;
    if (!status) { setNotice(ctx, "暂时无法确认是否送达。", "warning"); return; }
    if (status === "accepted" || status === "handled") return;
  }
  const localMessages = new Map(ctx.state.session.localMessages);
  if (!localMessages.delete(requestId)) return;
  patch(ctx, {
    draft: [entry.text, ctx.state.draft].filter(Boolean).join("\n\n"),
    attachments: [...entry.optimistic.attachments, ...ctx.state.attachments],
    references: [...entry.optimistic.references, ...ctx.state.references],
    session: { ...ctx.state.session, localMessages, transcriptRevision: ctx.state.session.transcriptRevision + 1 },
  });
  persistCurrentSession(ctx);
}
