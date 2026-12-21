import type { StoredReference } from "../../session-storage/session-storage-types.ts";

/** Append draft comments in quote order without moving inline objects in the typed text. */
export function messageText(text: string, references: readonly StoredReference[]): string {
  const notes = references.flatMap(({ note }) => note?.trim() ? [note] : []);
  return [text, ...notes].filter(Boolean).join("\n\n");
}
