import type { StoredReference } from "../../../workbench/session-storage/session-storage-types.ts";
import type { ChatActions } from "../../thread/chat-actions-types.ts";

export function attachSessionReference(actions: ChatActions, references: StoredReference[], sessionId: string, name?: string) {
  if (references.some((reference) => reference.type === "session" && reference.sessionId === sessionId)) return;
  actions.setReferences([...references, { type: "session", source: "user", sessionId, ...(name ? { name } : {}) }]);
}
