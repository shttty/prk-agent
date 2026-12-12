import { readTaskInput } from "../../../../shared/task-input/read-task-input.ts";
import type { TaskDraft } from "../../session-storage/session-storage-types.ts";
import { requestId } from "../requests/request-id.ts";

export function unpackDraft(message: string): TaskDraft {
  const { text, parts } = readTaskInput(message);
  const draft: TaskDraft = { draft: text, attachments: [], references: [] };
  for (const part of parts) {
    if (part.type === "browser-upload" && part.path) {
      const name = part.path.slice(part.path.lastIndexOf("/") + 1);
      draft.attachments.push({ id: requestId(), path: part.path, offset: part.offset, name, type: "", size: 0, loaded: 0 });
    } else draft.references.push(part);
  }
  return draft;
}
