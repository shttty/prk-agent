import type { ConversationHistory } from "../conversation-types.ts";
export function hiddenThinkingLabel(state: ConversationHistory) {
  return state.session.extensionUi?.hiddenThinkingLabel ?? state.session.extensionUiRender?.hiddenThinkingLabel;
}
