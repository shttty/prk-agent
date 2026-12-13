import type { StoreContext } from "../store-context-types.ts";
import type { ExtensionUiRenderArgs } from "../store-context-types.ts";
import { projectConversation } from "../../../chat/conversation/project-conversation.js";
import { scheduleExtensionUiRender } from "./schedule-extension-ui-render.ts";

/** Queue a render (the newest request wins); `null` drops the queued one. */
export function requestExtensionUiRender(ctx: StoreContext, args: ExtensionUiRenderArgs | null) {
  if (args === null) { clearTimeout(ctx.renderTimer); ctx.renderTimer = undefined; ctx.renderPending = null; return; }
  if (ctx.disposed || !ctx.state.session.extensionUi || ctx.state.session.connection !== "connected") return;
  const { state } = ctx;
  const historyStart = state.session.snapshot?.messageEntryIds?.[0];
  ctx.renderPending = {
    ...args,
    ...(historyStart ? { historyStart } : {}),
    // Only the request spread into the outgoing action needs hydration. Keep its original snapshot, not a later page.
    get toolContentExpandedIds() {
      const ids: string[] = [];
      if (!state.session.toolContents.size) return ids;
      for (const message of projectConversation(state)) {
        for (const part of message.content) {
          if (part.type !== "tool-call") continue;
          const { inputLoaded, outputLoaded, inputPreview, outputPreview } = part.metadata;
          if ((inputLoaded || outputLoaded) && (!inputPreview || inputLoaded) && (!outputPreview || outputLoaded)) ids.push(part.toolCallId);
        }
      }
      return ids;
    },
  };
  scheduleExtensionUiRender(ctx);
}
