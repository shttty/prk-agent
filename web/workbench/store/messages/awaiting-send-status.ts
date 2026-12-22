import type { LocalMessage } from "../store-types.ts";

export function awaitingSendStatus(entry: LocalMessage) {
  return entry.status === "unknown" || entry.status === "compacting" || entry.status === "starting";
}
