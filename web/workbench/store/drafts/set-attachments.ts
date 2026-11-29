import type { StoreContext } from "../store-context-types.ts";
import type { StoredAttachment } from "../../session-storage/session-storage-types.ts";
import { patch } from "../updates/patch.ts";
import { persistCurrentSession } from "./persist-current-session.ts";

/** Replaces the composer's attachments; an updater sees the current list, so uploads started together all land. */
export function setAttachments(ctx: StoreContext, value: StoredAttachment[] | ((current: StoredAttachment[]) => StoredAttachment[])) {
  patch(ctx, { attachments: typeof value === "function" ? value(ctx.state.attachments) : value });
  persistCurrentSession(ctx);
}
