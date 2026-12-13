import { prepareConversation } from "./prepare-conversation.ts";
import type { ConversationState, TranscriptMessage } from "./conversation-types.ts";
export function projectConversation(state: ConversationState): TranscriptMessage[] {
  const { prefix, projectTail } = prepareConversation(state);
  return prefix.concat(projectTail(state.session));
}
