import type { StoreContext } from "../store-context-types.ts";
import { patch } from "../updates/patch.ts";
import { persistCurrentSession } from "../drafts/persist-current-session.ts";

/** Explicit editing only restores the draft; it never submits or replays the original request. */
export function editLocalMessage(ctx: StoreContext, requestId: string) {
  const entry = ctx.state.session.localMessages.get(requestId);
  if (!entry?.optimistic || (entry.status !== "failed" && entry.status !== "unknown")) return;
  const localMessages = new Map(ctx.state.session.localMessages);
  localMessages.delete(requestId);
  patch(ctx, {
    draft: [entry.text, ctx.state.draft].filter(Boolean).join("\n\n"),
    attachments: [...entry.optimistic.attachments, ...ctx.state.attachments],
    references: [...entry.optimistic.references, ...ctx.state.references],
    session: { ...ctx.state.session, localMessages, transcriptRevision: ctx.state.session.transcriptRevision + 1 },
  });
  persistCurrentSession(ctx);
}
