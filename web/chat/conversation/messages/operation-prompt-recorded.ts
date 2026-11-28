import { isPayload } from "../../payload/is-payload.ts";
import type { ConversationSnapshot } from "../conversation-types.ts";

/**
 * Whether the running operation's opening prompt is in the SDK history. Operation start and SDK message timestamps both
 * come from the Gateway's clock, and the opening prompt is the operation's first user message, so any user message
 * stamped at or after the start means it is recorded.
 */
export function operationPromptRecorded(snapshot: ConversationSnapshot | null | undefined): boolean {
  const operation = snapshot?.operation;
  if (!operation) return false;
  return (snapshot.messages || []).some((message) => isPayload(message) && message.role === "user" && Number(message.timestamp) >= operation.startedAt);
}
