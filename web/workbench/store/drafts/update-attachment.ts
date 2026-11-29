import type { StoreContext } from "../store-context-types.ts";
import type { StoredAttachment } from "../../session-storage/session-storage-types.ts";
import { patch } from "../updates/patch.ts";
import { persistCurrentSession } from "./persist-current-session.ts";

/** Upload progress or outcome of one composer attachment; ignored once it was removed or the session changed. */
export function updateAttachment(ctx: StoreContext, id: string, changes: Pick<StoredAttachment, "loaded"> & Partial<Pick<StoredAttachment, "path" | "error">>) {
  if (!ctx.state.attachments.some((attachment) => attachment.id === id)) return;
  patch(ctx, { attachments: ctx.state.attachments.map((attachment) => attachment.id === id ? { ...attachment, ...changes } : attachment) });
  if (changes.path !== undefined || changes.error !== undefined) persistCurrentSession(ctx);
}
