/** The composer draft after quoting `text`: each line as a Markdown quote (`> `), after the current draft with a blank
 * line between. Used for terminal selections without a message source. */
export function quoteDraft(current: string, text: string): string {
  const quoted = text.replace(/\n+$/u, "").split("\n").map((line) => `> ${line}`).join("\n");
  return current ? `${current}\n\n${quoted}\n` : `${quoted}\n`;
}
