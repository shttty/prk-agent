import { dequal } from "dequal";
import type { TranscriptMessage } from "./conversation-types.ts";

/** Compare just the replacement suffix. A page prepend or a tool update replaces from zero and can move IDs. */
export function reuseUnchangedMessages(previous: TranscriptMessage[], next: TranscriptMessage[], from = 0): TranscriptMessage[] {
  if (!previous.length) return next;
  const byId = new Map<string, TranscriptMessage>();
  for (let index = from; index < previous.length; index += 1) {
    const message = previous[index];
    if (message) byId.set(message.id, message);
  }
  const stable = next.map((message) => {
    const old = byId.get(message.id);
    return old && dequal(old, message) ? old : message;
  });
  if (from + stable.length === previous.length && stable.every((message, index) => message === previous[from + index])) return previous;
  if (!from) return stable;
  const output = previous.slice(0, from);
  output.push(...stable);
  return output;
}
