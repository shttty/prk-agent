import { sessionTitle } from "../../../../sessions/session-title.ts";
import { useTranslation } from "react-i18next";
import type { SessionListRow } from "../../../tool-text/session-list-rows.ts";
import { useWorkbench } from "../../../../workbench/subscription/use-workbench.ts";
import { label as stateLabel } from "../../../../sessions/details/status-label.js";

export function SessionListResult({ rows }: { rows: SessionListRow[] }) {
  const { t } = useTranslation();
  const sessions = useWorkbench((state) => state.sessions);
  const labelOf = (id: string) => {
    const known = sessions?.get(id);
    return rows.find((row) => row.sessionId === id)?.sessionName || (known ? sessionTitle(known) : id);
  };
  if (!rows.length) return <div className="pi-session-list is-empty" data-count={0}>{t("toolCalls.sessions.empty")}</div>;
  return <ul className="pi-session-list" data-count={rows.length}>
    {rows.map((row) => <li key={row.sessionId} className="pi-session-entry" data-session-id={row.sessionId} data-state={row.state}
      data-owner={row.parentSessionId || undefined} data-pending-owner={row.pendingParentSessionId || undefined}>
      <div className="pi-session-entry-head">
        <strong className="pi-session-entry-label">{row.sessionName}</strong>
        {row.main && <span className="pi-session-entry-main" data-field="main">main</span>}
        <span className="pi-session-entry-state">{stateLabel(row.state)}</span>
      </div>
      <div className="pi-session-entry-relations">
        <span data-field="owner">{row.parentSessionId ? t("toolCalls.sessions.parent", { name: labelOf(row.parentSessionId) }) : t("toolCalls.sessions.none")}</span>
        {row.pendingParentSessionId ? <span data-field="pending-owner" className="is-pending">{t("toolCalls.sessions.pending", { name: labelOf(row.pendingParentSessionId) })}</span> : null}
      </div>
    </li>)}
  </ul>;
}
