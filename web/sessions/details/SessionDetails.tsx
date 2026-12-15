import { activeLanguage } from "../../i18n/language-preference.ts";
import { sessionLabelById } from "../sidebar/labels/session-label-by-id.ts";
import { sessionTitle } from "../session-title.ts";
import { useTranslation } from "react-i18next";
import { Stack } from "@mantine/core";
import { Text } from "@mantine/core";
import { Group } from "@mantine/core";
import { label } from "./status-label.ts";
import { SessionUsage } from "./SessionUsage.tsx";
import { SessionResources } from "./SessionResources.tsx";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import { issueLabel } from "../../instances/configuration-issue/issue-label.ts";
import type { PublicExecutionTarget } from "../../../src/gateway/wire/web-types.ts";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import type { Activity } from "../../workbench/store/store-types.ts";
import type { WorkbenchState } from "../../workbench/store/store-types.ts";
type SessionDetailsProps = { actions: WorkbenchActions; sessionId: string; opened: boolean };

/** The read-only 会话详情 of `sessionId`: facts, usage, loaded resources and the activity log. */
export function SessionDetails({ actions, sessionId, opened }: SessionDetailsProps) {
  const { t } = useTranslation();
  const sessionRow = useWorkbench((state: WorkbenchState) => state.sessions.get(sessionId));
  const sessions = useWorkbench((state: WorkbenchState) => state.sessions);
  const targets: PublicExecutionTarget[] = useWorkbench((state: WorkbenchState) => state.targets);
  const selectedSessionId = useWorkbench((state: WorkbenchState) => state.selectedSessionId);
  const streamId = useWorkbench((state: WorkbenchState) => state.session.streamId);
  const activities: Activity[] = useWorkbench((state: WorkbenchState) => state.session.activities);
  const model = useWorkbench((state: WorkbenchState) => state.session.snapshot?.model);
  const thinkingLevel = useWorkbench((state: WorkbenchState) => state.session.snapshot?.thinkingLevel);
  const hostState = useWorkbench((state: WorkbenchState) => state.session.snapshot?.state);
  const snapshotSessionId = useWorkbench((state: WorkbenchState) => state.session.snapshot?.sessionId);
  const sequence = useWorkbench((state: WorkbenchState) => state.session.snapshot?.sequence);
  const contextUsage = useWorkbench((state: WorkbenchState) => state.session.snapshot?.contextUsage);
  const kernel = useWorkbench((state: WorkbenchState) => state.session.snapshot?.kernel) || sessionRow?.kernel;
  const target = targets.find((item) => item.id === sessionRow?.target);
  const derivation = sessionRow?.derivation;
  const origin = derivation?.createdBy ? sessionLabelById(sessions, derivation.createdBy) : t("sessionDetails.sessionDetails.independent");
  const owner = derivation?.owner ? sessionLabelById(sessions, derivation.owner) : t("sessionDetails.sessionDetails.user");
  const pendingOwner = derivation?.pendingOwner ? sessionLabelById(sessions, derivation.pendingOwner) : "";
  return <Stack gap="md">
    <dl className="session-facts">
      <dt>{t("sessionDetails.sessionDetails.session")}</dt><dd id="session-name">{sessionRow ? sessionTitle(sessionRow) : "—"}</dd>
      <dt>{t("sessionDetails.sessionDetails.target")}</dt><dd>{target?.label || t("sessionDetails.sessionDetails.deleted")}</dd>
      <dt>{t("sessionDetails.sessionDetails.cwd")}</dt><dd id="session-cwd">{sessionRow?.cwd || "—"}</dd>
      <dt>Python</dt>
      {/* The instance's interpreter (no per-session one): unavailable without the instance, its pending mark without an interpreter. */}
      <dd id="kernel-state" data-python={target?.python || undefined} data-configuration-issue={sessionRow?.configurationIssue?.code}>{!target ? t("sessionDetails.sessionDetails.unavailable") : target.python || issueLabel(target.configurationIssue)}{t("sessionDetails.sessionDetails.kernelSeparator")}{kernel?.lastOutcome === "unknown" ? t("sessionDetails.sessionDetails.unknown") : label(kernel?.state || "not_started")}{kernel?.connectionStatus ? t("sessionDetails.sessionDetails.connection", { status: label(kernel.connectionStatus) }) : ""}</dd>
      <dt>{t("sessionDetails.sessionDetails.status")}</dt><dd id="host-state">{label(hostState || sessionRow?.state)}</dd>
      <dt>{t("sessionDetails.sessionDetails.id")}</dt><dd id="session-id">{snapshotSessionId || sessionRow?.sessionId || "—"}</dd>
      <dt>{t("sessionDetails.sessionDetails.sequence")}</dt><dd id="sequence-state" data-stream-id={streamId || undefined}>{sequence ?? "—"}</dd>
      <dt>{t("sessionDetails.sessionDetails.model")}</dt><dd>{model || "—"}</dd><dt>Thinking</dt><dd>{thinkingLevel || "—"}</dd>
      <dt>{t("sessionDetails.sessionDetails.origin")}</dt><dd>{origin}</dd>
      <dt>{t("sessionDetails.sessionDetails.owner")}</dt><dd>{owner}</dd>
      {pendingOwner ? <><dt>{t("sessionDetails.sessionDetails.pending")}</dt><dd id="session-pending-owner" data-session-id={derivation?.pendingOwner}>{pendingOwner}</dd></> : null}
      <dt>{sessionRow?.main ? t("sessionDetails.sessionDetails.space") : t("sessionDetails.sessionDetails.project")}</dt><dd id="session-project">{sessionRow?.main ? "main" : sessionRow?.projectName || "—"}</dd>
      {derivation && <><dt>{t("sessionDetails.sessionDetails.lifecycle")}</dt><dd>{t("sessionDetails.sessionDetails.derivation", { lifecycle: derivation.lifecycle || "—", phase: derivation.phase || "—", model: derivation.model || "—" })}</dd></>}
    </dl>
    <SessionUsage actions={actions} opened={opened} sessionKey={`${sessionRow?.sessionId || ""}:${streamId || ""}:${snapshotSessionId || ""}`} contextUsage={contextUsage} />
    {sessionRow?.sessionId === selectedSessionId && sessionRow?.state !== "closed" ? <SessionResources /> : null}
    <details className="diagnostics"><summary>{t("sessionDetails.sessionDetails.activity")}</summary>
      <div id="activity-feed" className="activity-feed" aria-label={t("sessionDetails.sessionDetails.activityLabel")}>
        {!activities.length && <Text size="sm" c="dimmed">{t("sessionDetails.sessionDetails.empty")}</Text>}
        {activities.map((item) => <article className={`activity-card is-${item.tone || "info"}`} key={item.id}>
          <Group justify="space-between" gap="xs"><Text size="sm" fw={500}>{item.title}</Text><Text component="time" size="xs" c="dimmed">{item.time ? new Date(item.time).toLocaleTimeString(activeLanguage) : ""}</Text></Group>
          {item.meta && <Text size="xs" c="dimmed">{item.meta}</Text>}
        </article>)}
      </div>
    </details>
  </Stack>;
}
