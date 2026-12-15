import { sessionTitle } from "../../../sessions/session-title.ts";
import type { SessionRows } from "../../../workbench/store/store-types.ts";
import type { ReferenceCandidateView } from "../composer-types.ts";
import { isSessionReferenceSource } from "./is-session-reference-source.ts";

const MAX_SESSION_CANDIDATES = 8;

export function searchSessionReferences(rows: SessionRows, selectedSessionId: string, query: string): ReferenceCandidateView[] {
  const term = query.toLocaleLowerCase();
  return [...rows.values()]
    .filter((row) => isSessionReferenceSource(row, selectedSessionId))
    .filter((row) => `${row.label ?? ""} ${row.projectName ?? ""}`.toLocaleLowerCase().includes(term))
    .sort((a, b) => Math.max(b.recentActivityAt ?? 0, b.startedAt ?? 0, b.finishedAt ?? 0) - Math.max(a.recentActivityAt ?? 0, a.startedAt ?? 0, a.finishedAt ?? 0))
    .slice(0, MAX_SESSION_CANDIDATES)
    .map((row) => ({ type: "session", source: "user", sessionId: row.sessionId, name: sessionTitle(row), projectName: row.projectName, selectable: true }));
}
