/** `text` with one `[prk-attachment path="…"]` line per uploaded path, after a blank line. */
export function formatAttachmentReferences(text: string, paths: readonly string[]): string {
  const lines = paths.map((path) => `[prk-attachment path=${JSON.stringify(path)}]`);
  return [text, lines.join("\n")].filter(Boolean).join("\n\n");
}
