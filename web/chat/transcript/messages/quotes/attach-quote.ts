import type { ChatActions } from "../../../thread/chat-actions-types.ts";
import type { WorkbenchState } from "../../../../workbench/store/store-types.ts";

export function attachQuote(actions: ChatActions, state: WorkbenchState, text: string, role: string, sessionId?: string, entryId?: string) {
  if (!text.trim() || !state.selectedSessionId || (sessionId && sessionId !== state.selectedSessionId)) return;
  const name = role === "assistant" ? "助手" : role === "user" ? "用户" : "引用";
  const offset = state.draft.length + state.references.length + state.attachments.filter((item) => item.path).length;
  actions.setReferences([...state.references, { type: "message", source: "user", text, name, offset,
    ...(sessionId && entryId ? { sessionId, entryId } : {}),
  }]);
  window.getSelection()?.removeAllRanges();
  document.getElementById("composer")?.focus();
}
