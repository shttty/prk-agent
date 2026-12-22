import type { SessionHostSnapshot } from "../../../../src/gateway/wire/web-types.ts";
import { isPayload } from "../../payload/is-payload.ts";

/** A visible SDK message can announce new conversation content; tools and hidden lifecycle notes cannot. */
export function lastNotifiableEntry(snapshot: Pick<SessionHostSnapshot, "messageEntryIds" | "messages"> | null | undefined) {
  const ids = snapshot?.messageEntryIds;
  if (!ids) return undefined;
  const index = ids.findLastIndex((id, index) => {
    const message: unknown = snapshot.messages[index];
    return Boolean(id) && isPayload(message) && (message.role === "user" || message.role === "assistant" || message.role === "system" || (message.role === "custom" && message.customType !== "kernel-event" && message.display !== false));
  });
  return ids[index] ?? undefined;
}
