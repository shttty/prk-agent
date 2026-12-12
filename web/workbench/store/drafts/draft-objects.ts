import type { TaskDraft } from "../../session-storage/session-storage-types.ts";

/** New objects without a cursor position go at the end. */
export function draftObjects({ references, attachments }: Pick<TaskDraft, "references" | "attachments">) {
  return [...references, ...attachments].sort((a, b) => (a.offset ?? Infinity) - (b.offset ?? Infinity));
}
