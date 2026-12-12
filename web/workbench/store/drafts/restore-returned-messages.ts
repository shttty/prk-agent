import type { StoreContext } from "../store-context-types.ts";
import { patch } from "../updates/patch.ts";
import { mergeEntry } from "../updates/merge-entry.ts";
import { persistCurrentSession } from "./persist-current-session.ts";
import { joinDrafts } from "./join-drafts.ts";
import { unpackDraft } from "./unpack-draft.ts";

/** Put inputs a stopped operation never read back into the composer; `returnedMessages` is the Gateway's list of their texts. */
export function restoreReturnedMessages(ctx: StoreContext, operationId: string | undefined, returnedMessages: unknown, sessionId: string | null = ctx.state.selectedSessionId) {
  if (!Array.isArray(returnedMessages) || !returnedMessages.length || ctx.state.selectedSessionId !== sessionId) return;
  const returned = returnedMessages.filter((message): message is string => typeof message === "string");
  if (!operationId) {
    patch(ctx, { ...joinDrafts(ctx.state, ...returned.map(unpackDraft)), session: { ...ctx.state.session, restoredDraft: { count: returned.length } } });
    persistCurrentSession(ctx);
    return;
  }
  const restoredQueueCount = ctx.state.session.operations.get(operationId)?.restoredQueueCount || 0;
  const messages = returned.slice(restoredQueueCount);
  if (!messages.length) return;
  // Only request/operation events can retire send receipts; the SDK returns no request IDs here.
  const previousCount = ctx.state.session.restoredDraft?.operationId === operationId ? ctx.state.session.restoredDraft.count : 0;
  patch(ctx, { ...joinDrafts(ctx.state, ...messages.map(unpackDraft)), session: { ...ctx.state.session, operations: mergeEntry(ctx.state.session.operations, operationId, { restoredQueueCount: returned.length }), restoredDraft: { operationId, count: messages.length + previousCount } } });
  persistCurrentSession(ctx);
}
