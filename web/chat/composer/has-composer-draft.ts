import type { StoredReference } from "./composer-types.ts";

export function hasComposerDraft(text: string, attachments: readonly { path?: string }[], references: readonly StoredReference[] = []): boolean {
  return Boolean(text.trim() || attachments.length || references.some(({ note }) => note?.trim())) && attachments.every(({ path }) => path !== undefined);
}
