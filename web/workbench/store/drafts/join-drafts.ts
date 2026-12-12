import type { TaskDraft } from "../../session-storage/session-storage-types.ts";
import { draftObjects } from "./draft-objects.ts";

export function joinDrafts(...drafts: TaskDraft[]): TaskDraft {
  const result: TaskDraft = { draft: "", attachments: [], references: [] };
  for (const draft of drafts) {
    if (result.draft && draft.draft) result.draft += "\n\n";
    const start = result.draft.length + result.attachments.length + result.references.length;
    result.draft += draft.draft;
    for (const [index, object] of draftObjects(draft).entries()) {
      const offset = object.offset === undefined ? undefined : start + Math.min(object.offset, draft.draft.length + index);
      const placed = offset === undefined ? object : { ...object, offset };
      if ("id" in placed) result.attachments.push(placed);
      else result.references.push(placed);
    }
  }
  return result;
}
