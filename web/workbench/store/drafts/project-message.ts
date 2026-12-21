import { quoteNumbers } from "../../../chat/composer/quote-numbers.ts";
import type { StoredReference, TaskDraft } from "../../session-storage/session-storage-types.ts";
import { draftObjects } from "./draft-objects.ts";

/** The directory places each quote before its comment without copying the source into Markdown. */
export function projectMessage(text: string, draft: Pick<TaskDraft, "references" | "attachments">) {
  const original = draftObjects(draft);
  const quotes = quoteNumbers(original.filter((item): item is StoredReference => !("id" in item)));
  if (!quotes.length) return { text, objects: original };

  let prefix = "";
  const objects: typeof original = [];
  for (const { reference, number } of quotes) {
    objects.push({ ...reference, offset: prefix.length + objects.length });
    if (!reference.note?.trim()) continue;
    if (prefix) prefix += "\n\n";
    const label = quotes.length > 1 ? `[Quote ${number}] ` : "";
    prefix += `> ${label}${reference.note.replace(/\r\n?|\n/gu, "\n> ")}`;
  }
  if (text.trim() || original.length > quotes.length) prefix += prefix ? "\n\n---\n\n" : "---\n\n";

  // Strip the old object slots before adding the new ones. JS string lengths are UTF-16 units.
  for (const [index, item] of original.entries()) {
    if (!("id" in item) && item.text !== undefined) continue;
    const at = item.offset === undefined ? text.length : item.offset - index;
    objects.push({ ...item, offset: prefix.length + at + objects.length });
  }
  return { text: prefix + text, objects };
}
