import type { StoreContext } from "../store-context-types.ts";
import { patchSession } from "../updates/patch-session.ts";

/** Retire a command receipt or leave an ordinary send in view for retry/edit. */
export function markLocalSendFailed(ctx: StoreContext, requestId: string, error: string) {
  const entry = ctx.state.session.localMessages.get(requestId);
  if (!entry) return;
  const localMessages = new Map(ctx.state.session.localMessages);
  if (entry.optimistic) localMessages.set(requestId, { ...entry, status: "failed", error, unconfirmable: undefined });
  else localMessages.delete(requestId);
  patchSession(ctx, { localMessages, transcriptRevision: ctx.state.session.transcriptRevision + 1 });
}
