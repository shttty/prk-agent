import type { ThreadMessage } from "@assistant-ui/react";
import { projectedMessage } from "../../../conversation/messages/projected-message.ts";
import type { TranscriptMessage } from "../../../conversation/conversation-types.ts";

// Only the virtual rows are grouped. Each letter keeps its assistant-ui scope and reveal target.
export function groupArrivals(ids: readonly string[], messages: readonly ThreadMessage[]) {
  const keys: string[] = [];
  const rows = new Map<string, number>();
  const batches = new Map<string, TranscriptMessage[]>();
  const indices: number[] = [];
  let batch: TranscriptMessage[] | undefined;
  for (const [index, id] of ids.entries()) {
    const row = messages[index];
    const message = row && projectedMessage(row);
    const peer = message?.metadata.custom?.peerMessage;
    if (message && peer && peer.report.kind !== "status") {
      if (!batch) {
        batch = [];
        const key = `arrival:${id}`;
        keys.push(key);
        indices.push(index);
        batches.set(key, batch);
        rows.set(key, keys.length - 1);
      }
      batch.push(message);
    } else {
      batch = undefined;
      keys.push(id);
      indices.push(index);
    }
    rows.set(id, keys.length - 1);
  }
  return { keys, rows, batches, indices };
}
