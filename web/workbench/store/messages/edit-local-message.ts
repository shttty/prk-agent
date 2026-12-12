import type { StoreContext } from "../store-context-types.ts";
import { patch } from "../updates/patch.ts";
import { persistCurrentSession } from "../drafts/persist-current-session.ts";
import { joinDrafts } from "../drafts/join-drafts.ts";

/** Explicit editing only restores the draft; it never submits or replays the original request. */
export function editLocalMessage(ctx: StoreContext, requestId: string) {
  const entry = ctx.state.session.localMessages.get(requestId);
  if (!entry?.optimistic || (entry.status !== "failed" && entry.status !== "unknown")) return;
  const localMessages = new Map(ctx.state.session.localMessages);
  localMessages.delete(requestId);
  patch(ctx, {
    ...joinDrafts({ draft: entry.text, ...entry.optimistic }, ctx.state),
    session: { ...ctx.state.session, localMessages, transcriptRevision: ctx.state.session.transcriptRevision + 1 },
  });
  persistCurrentSession(ctx);
}
