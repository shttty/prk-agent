import { sessionTitle } from "../../sessions/session-title.ts";
import { isPayload } from "../payload/is-payload.ts";
import type { Payload } from "../payload/is-payload.ts";
import { asText } from "./as-text.ts";

export type SessionListRow = { sessionId: string; sessionName: string; state: string; parentSessionId: string | null; pendingParentSessionId: string; createdBy: string; projectId: string; main: boolean };

/** Compact rows identified by native sessionId. */
export function sessionListRows(result: Payload | undefined): SessionListRow[] | null {
  if ([result?.details, result?.structuredContent].some((value) => isPayload(value) && Array.isArray(value.recent))) return null;
  const rows: unknown = Array.isArray(result?.details) ? result.details : result?.structuredContent;
  if (!Array.isArray(rows) || !rows.every((row) => isPayload(row) && asText(row.sessionId))) return null;
  return rows.filter(isPayload).map((row) => ({
    sessionId: asText(row.sessionId),
    sessionName: sessionTitle({ label: asText(row.sessionName) }),
    state: asText(row.state),
    parentSessionId: row.parentSessionId === null ? null : asText(row.parentSessionId) || null,
    pendingParentSessionId: asText(row.pendingParentSessionId),
    createdBy: asText(row.createdBy), projectId: asText(row.projectId),
    main: row.main === true,
  }));
}
