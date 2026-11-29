/** Text or attachments to send, and every attachment already in the target's upload library. */
export function hasComposerDraft(text: string, attachments: readonly { path?: string }[]): boolean {
  return Boolean(text.trim() || attachments.length) && attachments.every(({ path }) => path !== undefined);
}
