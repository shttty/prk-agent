import type { Reference } from "../conversation-types.ts";

const CLOSE = "\n[/session-reference]";
const BLOCK = /(?:^|\n\n)\[session-reference sessionId=("(?:[^"\\\r\n]|\\.)*") title=("(?:[^"\\\r\n]|\\.)*")(?: truncated=true)?\]\n[\s\S]*?\n\[\/session-reference\](?=\n\n|$)/g;

/** Only a complete, contiguous run of Gateway blocks at the end is an attachment. */
export function splitSessionReferences(text: string): { text: string; references: Reference[] } {
  if (!text.endsWith(CLOSE)) return { text, references: [] };
  const references: Reference[] = [];
  let start = 0;
  let end = -1;
  for (const match of text.matchAll(BLOCK)) {
    const [, encodedId, encodedTitle] = match;
    if (encodedId === undefined || encodedTitle === undefined) continue;
    const sessionId = parseString(encodedId);
    const name = parseString(encodedTitle);
    if (match.index !== end) {
      start = match.index;
      references.length = 0;
    }
    if (!sessionId || name === undefined) {
      end = -1;
      continue;
    }
    references.push({ type: "session", source: "会话", sessionId, name: name || sessionId });
    end = match.index + match[0].length;
  }
  return end === text.length ? { text: text.slice(0, start), references } : { text, references: [] };
}

function parseString(literal: string): string | undefined {
  try {
    const value: unknown = JSON.parse(literal);
    return typeof value === "string" ? value : undefined;
  } catch {
    return undefined;
  }
}
