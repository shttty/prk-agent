import type { SessionRow } from "../../../workbench/store/store-types.ts";

export function isSessionReferenceSource(row: SessionRow | undefined, selectedSessionId: string): row is SessionRow {
  return row !== undefined && Boolean(row.target) && row.state !== "closing" && row.sessionId !== selectedSessionId;
}
