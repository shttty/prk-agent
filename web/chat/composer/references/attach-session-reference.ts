import type { StoredReference } from "../../../workbench/session-storage/session-storage-types.ts";
import type { ChatActions } from "../../thread/chat-actions-types.ts";

export function attachSessionReference(actions: ChatActions, references: StoredReference[], sessionId: string, name?: string, draft?: string) {
  const exists = references.some((reference) => reference.type === "session" && reference.sessionId === sessionId);
  actions.setReferences(exists ? references : [...references, { type: "session", source: "user", sessionId, ...(name ? { name } : {}) }], draft);
}
