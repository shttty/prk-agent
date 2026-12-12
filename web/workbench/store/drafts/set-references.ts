import type { StoreContext } from "../store-context-types.ts";
import type { StoredReference } from "../../session-storage/session-storage-types.ts";
import { setDraft } from "./set-draft.ts";

export function setReferences(ctx: StoreContext, value: StoredReference[], draft = ctx.state.draft) {
  const attachments = ctx.state.attachments;
  const start = draft.length + attachments.filter((item) => item.path).length;
  const references = value.map((item, index) => item.offset !== undefined ? item : { ...item, offset: start + index });
  setDraft(ctx, draft, { references, attachments });
}
