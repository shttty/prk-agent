import type { StoreContext } from "../store-context-types.ts";
import type { RestoredQueueCount, SavedSendEntry } from "../../session-storage/session-storage-types.ts";
import { MAX_RECENT_OPERATIONS } from "../store-constants.ts";

export function persistCurrentSession(ctx: StoreContext) {
  const sessionId = ctx.state.selectedSessionId;
  if (!sessionId) return;
  const restoredQueueCounts: RestoredQueueCount[] = [];
  for (const [operationId, { restoredQueueCount = 0 }] of ctx.state.session.operations) {
    if (restoredQueueCount > 0) restoredQueueCounts.push([operationId, restoredQueueCount]);
  }
  // Kept across reloads until the Gateway's record settles them; a reload alone proves nothing about delivery. A send
  // still in flight is saved the same way: its text already left the composer, and only that record can say where it went.
  const sendReceipts: SavedSendEntry[] = [];
  for (const [requestId, { status, text, streamId, optimistic, error, unconfirmable }] of ctx.state.session.localMessages) {
    if (status !== "accepted") sendReceipts.push([requestId, { status: status === "failed" ? "failed" : "unknown", text, streamId, optimistic, error, unconfirmable }]);
  }
  ctx.storage.persistSession(sessionId, {
    draft: ctx.state.draft,
    presentation: ctx.state.presentation,
    attachments: ctx.state.attachments,
    references: ctx.state.references,
    restoredQueueCounts: restoredQueueCounts.slice(-MAX_RECENT_OPERATIONS),
    sendReceipts,
  });
}
