import type { EntryRecord } from "../../../src/gateway/wire/web-types.ts";

export function sessionEntryLabels(entries: readonly EntryRecord[], sessionId: string | undefined): string {
  return entries.filter((entry) => entry.sessionId === sessionId).map((entry) => entry.label).join(" · ");
}
