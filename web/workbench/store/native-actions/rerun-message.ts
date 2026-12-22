import type { StoreContext } from "../store-context-types.ts";
import type { NativeMessageRef } from "./native-action-types.ts";
import { executeNativeAction } from "./execute-native-action.ts";
import { setDraft } from "../drafts/set-draft.ts";
import { sendMessage } from "../messages/send-message.ts";
import { unpackDraft } from "../drafts/unpack-draft.ts";

export async function rerunMessage(ctx: StoreContext, message: NativeMessageRef, { mode, destination }: { mode: "retry" | "edit"; destination?: "new" | "here" }): Promise<boolean> {
  const custom = message.metadata?.custom;
  if (ctx.state.session.pending.has("nativeActionPending") || message.role !== "user" || !custom?.entryId || typeof custom.rerunText !== "string"
    || custom.entrySessionId !== ctx.state.selectedSessionId) return false;
  let moved: boolean;
  if (destination === "new") {
    if (!custom.forkBeforeEntryId) return false;
    moved = await executeNativeAction(ctx, "fork-reply", { entryId: custom.forkBeforeEntryId }, { callerReports: true });
  } else {
    moved = await executeNativeAction(ctx, "tree", { entryId: custom.entryId }, { callerReports: true });
  }
  if (!moved) return false;
  const { draft, attachments, references } = unpackDraft(custom.rerunText);
  if (mode === "edit") {
    setDraft(ctx, draft, { attachments, references });
    return true;
  }
  return sendMessage(ctx, draft, { attachments, references });
}
