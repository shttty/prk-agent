import type { SavedSessionState } from "../../session-storage/session-storage-types.ts";
import type { LocalMessage } from "../store-types.ts";

/** Restored local bubbles and any command receipts that are still awaiting confirmation. */
export function savedSendReceipts(saved: Pick<SavedSessionState, "sendReceipts"> | null): Map<string, LocalMessage> {
  return new Map(saved?.sendReceipts);
}
