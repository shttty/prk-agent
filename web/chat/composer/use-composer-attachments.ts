import { useAttachmentInput } from "./attachments/use-attachment-input.ts";
import type { ChatActions } from "../thread/chat-actions-types.ts";
export function useComposerAttachments({ actions, sessionId, target }: { actions: ChatActions; sessionId: string; target: string | undefined }) {
  const attach = useAttachmentInput({ actions, sessionId, target });
  return { attach };
}
