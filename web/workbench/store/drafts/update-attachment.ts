import type { StoreContext } from "../store-context-types.ts";
import type { StoredAttachment } from "../../session-storage/session-storage-types.ts";
import { patch } from "../updates/patch.ts";
import { persistCurrentSession } from "./persist-current-session.ts";

/** A switched-away session receives just the final outcome, not each progress tick. */
export function updateAttachment(ctx: StoreContext, sessionId: string, id: string, changes: Pick<StoredAttachment, "loaded"> & Partial<Pick<StoredAttachment, "path" | "error">>) {
  const selected = sessionId === ctx.state.selectedSessionId;
  const final = changes.path !== undefined || changes.error !== undefined;
  if (!selected && !final) return;
  const owner = selected ? ctx.state : ctx.storage.sessionState(sessionId);
  if (!owner.attachments.some((attachment) => attachment.id === id)) return;
  const attachments = owner.attachments.map((attachment) => attachment.id === id ? { ...attachment, ...changes } : attachment);
  // Keep a multiple-file pick in picker order, irrespective of transfer completion order.
  if (changes.path && attachments.every((item) => item.path || item.error)) {
    let offset = owner.draft.length + owner.references.length;
    for (const [index, item] of attachments.entries()) {
      if (!item.path) continue;
      if (item.offset === undefined) attachments[index] = { ...item, offset };
      offset++;
    }
  }
  if (!selected) return ctx.storage.persistSession(sessionId, { attachments });
  patch(ctx, { attachments });
  if (final) persistCurrentSession(ctx);
}
