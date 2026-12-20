import { t } from "../../../../i18n/assemble-i18n.ts";
import type { ChatActions } from "../../../thread/chat-actions-types.ts";
import type { WorkbenchState } from "../../../../workbench/store/store-types.ts";

export function attachQuote(actions: ChatActions, state: WorkbenchState, text: string, role: string, sessionId?: string, entryId?: string, note?: string) {
  if (!text.trim() || !state.selectedSessionId || (sessionId && sessionId !== state.selectedSessionId)) return;
  const name = role === "assistant" ? t("transcript.quote.assistant") : role === "peer" ? t("transcript.message.peer") : role === "user" ? t("transcript.quote.user") : t("transcript.quote.fallback");
  actions.setReferences([...state.references, { type: "message", source: "user", text, name,
    ...(sessionId && entryId ? { sessionId, entryId } : {}),
  }]);
  if (note) actions.setDraft(state.draft + note);
  document.getElementById("composer")?.focus();
}
