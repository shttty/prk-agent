import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { WorkbenchState } from "../page-types.ts";
import type { PublicExecutionTarget } from "../../../../src/gateway/wire/web-types.ts";
import StatusDot from "../../../design-system/status-dot/StatusDot.tsx";
import { statusTone } from "../../../sessions/details/status-tone.ts";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.js";
import { sessionEntryLabels } from "../../../sessions/entries/session-entry-labels.ts";
import type { SelectedRow } from "../../../workbench/store/store-types.ts";

/** Desktop: which session this is, on one quiet line in the chat column's control strip (no title bar of its own):
 * name · bound entries · space/child · instance · model. Every part comes from the workbench row and the live snapshot. */
export function SessionHeading({ titleMenu, sessionRow }: { titleMenu: ReactNode; sessionRow: SelectedRow }) {
  const { t } = useTranslation();
  const instance = useWorkbench((state: WorkbenchState) => state.targets.find((target: PublicExecutionTarget) => target.id === sessionRow.target)?.label) || sessionRow.target || "";
  const snapshotModel = useWorkbench((state: WorkbenchState) => state.session.snapshot?.model);
  const status = useWorkbench(state => state.session.snapshot?.state) || sessionRow.state;
  const model = typeof snapshotModel === "string" ? snapshotModel : "";
  const entryLabels = useWorkbench((state: WorkbenchState) => sessionEntryLabels(state.entries, sessionRow.sessionId));
  const facts = [sessionRow.main ? "main" : sessionRow.derivation ? t("shell.heading.child") : "", instance, sessionRow.projectName, model].filter(Boolean);
  return <div className="pi-session-heading" id="session-heading" data-kind={sessionRow.main ? "main" : sessionRow.derivation ? "child" : "session"}>
    {titleMenu}
    <StatusDot tone={statusTone(status)} size={7} />
    {entryLabels && <span className="pi-session-fact" data-session-entry-labels="" title={entryLabels}>{entryLabels}</span>}
    {facts.map((fact, index) => <span key={index} className="pi-session-fact">{fact}</span>)}
  </div>;
}
