import { sessionTitle } from "../../../../sessions/session-title.ts";
import { useTranslation } from "react-i18next";
import type { SessionListRow } from "../../../tool-text/session-list-rows.ts";
import { useWorkbench } from "../../../../workbench/subscription/use-workbench.ts";
import { label as stateLabel } from "../../../../sessions/details/status-label.js";

/** Reachable sessions with state, main membership and current parent; legacy history may also carry project/creator. */
export function SessionListResult({ rows }: { rows: SessionListRow[] }) {
  const { t } = useTranslation();
  const sessions: Map<string, { label?: string; projectId?: string; projectName?: string }> | undefined = useWorkbench((state: { sessions?: Map<string, { label?: string; projectId?: string; projectName?: string }> }) => state.sessions);
  const labelOf = (id: string) => {
    const known = sessions?.get(id);
    return rows.find((row) => row.sessionId === id)?.sessionName || (known ? sessionTitle(known) : id);
  };
  const projectOf = (id: string) => [...(sessions?.values() ?? [])].find((sessionRow) => sessionRow.projectId === id && sessionRow.projectName)?.projectName || id;
  if (!rows.length) return <div className="pi-session-list is-empty" data-count={0}>{t("toolCalls.sessions.empty")}</div>;
  return <ul className="pi-session-list" data-count={rows.length}>
    {rows.map((row) => <li key={row.sessionId} className="pi-session-entry" data-session-id={row.sessionId} data-state={row.state}
      data-owner={row.parentSessionId || undefined} data-created-by={row.createdBy || undefined} data-pending-owner={row.pendingParentSessionId || undefined} data-project={row.projectId || undefined}>
      <div className="pi-session-entry-head">
        <strong className="pi-session-entry-label">{row.sessionName}</strong>
        {row.main && <span className="pi-session-entry-project" data-field="main">main</span>}
        <span className="pi-session-entry-state">{stateLabel(row.state)}</span>
        {row.projectId ? <span className="pi-session-entry-project" data-field="project">{projectOf(row.projectId)}</span> : null}
      </div>
      <div className="pi-session-entry-relations">
        <span data-field="owner">{row.parentSessionId ? t("toolCalls.sessions.parent", { name: labelOf(row.parentSessionId) }) : t("toolCalls.sessions.none")}</span>
        {row.createdBy && row.createdBy !== row.parentSessionId ? <span data-field="created-by">{t("toolCalls.sessions.creator", { name: labelOf(row.createdBy) })}</span> : null}
        {row.pendingParentSessionId ? <span data-field="pending-owner" className="is-pending">{t("toolCalls.sessions.pending", { name: labelOf(row.pendingParentSessionId) })}</span> : null}
      </div>
    </li>)}
  </ul>;
}
