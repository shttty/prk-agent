import { DIRECTORY } from "./task-input-constants.ts";
import type { TaskPart } from "./task-input-types.ts";

/** Pi keeps only strings in the queue. Index the actual blocks, never a second copy of their contents. */
export function formatTaskInput(body: string, parts: readonly TaskPart[], blocks: readonly string[]): string {
  // A literal directory in ordinary input gets one empty outer frame. Decoding is never recursive.
  if (!parts.length && !body.includes(DIRECTORY)) return body;
  const directory = parts.map((part, index) => {
    const { type, sessionId, entryId, name, target, path, offset } = part;
    const length = blocks[index]!.length;
    const location = { type, length, offset: offset ?? body.length + index };
    return type === "browser-upload" ? location : { ...location, sessionId, entryId, name, target, path };
  });
  return [body, ...blocks].filter(Boolean).join("\n\n") + DIRECTORY + JSON.stringify([body.length, ...directory]) + "]";
}
