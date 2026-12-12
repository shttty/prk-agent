import type { StoreContext } from "../store-context-types.ts";
import { patch } from "../updates/patch.ts";
import { persistCurrentSession } from "./persist-current-session.ts";
import type { TaskDraft } from "../../session-storage/session-storage-types.ts";

export function setDraft(ctx: StoreContext, draft: string, objects?: Pick<TaskDraft, "attachments" | "references">) {
  patch(ctx, { draft, ...objects, session: { ...ctx.state.session, ...(draft.trim() ? {} : { restoredDraft: null }) } });
  persistCurrentSession(ctx);
}
