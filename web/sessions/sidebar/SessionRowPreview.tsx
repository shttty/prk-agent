import { errorMessage } from "../../workbench/store/requests/error-message.ts";
import { useTranslation } from "react-i18next";
import type { ReactElement } from "react";
import { Flex, Stack, Text, Tooltip } from "@mantine/core";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import { issueLabel } from "../../instances/configuration-issue/issue-label.ts";
import type { SessionRow, SessionRows } from "../../workbench/store/store-types.ts";
import type { RowState } from "./labels/row-state.ts";
import { sessionLabelById } from "./labels/session-label-by-id.ts";
import { sessionTargetLabel } from "./labels/session-target-label.ts";
import { stateLabel } from "./labels/state-label.ts";
import type { TargetMap } from "./sidebar-types.ts";

type SessionFactsProps = { sessionRow: SessionRow; state: RowState; sessions: SessionRows; targets: TargetMap; entryLabels?: string };
type SessionRowPreviewProps = SessionFactsProps & { children: ReactElement; disabled?: boolean };

export function SessionRowPreview({ children, disabled, ...facts }: SessionRowPreviewProps) {
  return <Tooltip label={<SessionFacts {...facts} />} disabled={disabled} multiline withinPortal
    position="right" offset={36} middlewares={{ flip: { fallbackAxisSideDirection: "end" } }}
    openDelay={700} events={{ hover: true, focus: true, touch: false }}
    w="min(360px, calc(100vw - 24px))" p={14} radius={14} bg="var(--pi-surface)" c="var(--pi-ink)"
    style={{ overflowWrap: "anywhere", boxShadow: "var(--pi-shadow-overlay)", border: "1px solid var(--pi-line)" }}>
    {children}
  </Tooltip>;
}

function SessionFacts({ sessionRow, state, sessions, targets, entryLabels }: SessionFactsProps) {
  const { t } = useTranslation();
  const { sessionId, derivation, configurationIssue, recovery } = sessionRow;
  const issue = configurationIssue ? issueLabel(configurationIssue) : recovery?.status === "unavailable" ? errorMessage(recovery) : "";
  const task = derivation?.task.trim();
  return <Stack gap={8} data-session-preview={sessionId}>
    <Flex align="baseline" gap={10}>
      <Text size="sm" fw={600} flex={1} miw={0} lineClamp={3}>{sessionLabelById(sessions, sessionId)}</Text>
      <Flex align="center" gap={6} flex="none" data-state={state.key}>
        <StatusDot tone={state.tone} size={7} />
        <Text size="xs">{statusText(sessionRow, state, t)}</Text>
      </Flex>
    </Flex>
    {issue && <Text size="xs" c="var(--pi-warn)" lineClamp={3}>{issue}</Text>}
    {task && <Text fz={13} c="var(--pi-ink-2)" lineClamp={4}><Text span inherit c="dimmed" mr={8}>{t("sidebar.sessionRowPreview.task")}</Text>{task}</Text>}
    <Flex component="dl" direction="column" gap={4} m={0} pt={8} style={{ borderTop: "1px solid var(--pi-line)" }}>
      <Fact label={t("sidebar.sessionRowPreview.source")} value={derivation ? sessionLabelById(sessions, derivation.createdBy) : t("sidebar.sessionRowPreview.independent")} />
      <Fact label={t("sidebar.sessionRowPreview.owner")} value={derivation?.owner ? sessionLabelById(sessions, derivation.owner) : t("sidebar.sessionRowPreview.user")} />
      {derivation?.pendingOwner && <Fact label={t("sidebar.sessionRowPreview.pending")} value={sessionLabelById(sessions, derivation.pendingOwner)} />}
      {entryLabels && <Fact label={t("sidebar.sessionRowPreview.entry")} value={entryLabels} />}
      <Fact label={t("sidebar.sessionRowPreview.target")} value={sessionTargetLabel(sessionRow, targets)} />
      <Fact label={t("sidebar.sessionRowPreview.cwd")} value={sessionRow.cwd || "—"} path />
    </Flex>
  </Stack>;
}

type FactProps = { label: string; value: string; path?: boolean };

function Fact({ label, value, path }: FactProps) {
  return <Flex gap={10}>
    <Text component="dt" size="xs" w={52} flex="none" c="dimmed">{label}</Text>
    <Text component="dd" size="xs" m={0} miw={0} ff={path ? "var(--pi-font-mono)" : undefined} lineClamp={path ? 6 : 2}>{value}</Text>
  </Flex>;
}

function statusText(row: SessionRow, state: RowState, t: import("i18next").TFunction) {
  if (row.asking) return row.blocked ? t("sidebar.sessionRowPreview.answer") : t("sidebar.sessionRowPreview.asking", { label: state.label });
  if (row.blocked) return t("sidebar.sessionRowPreview.blocked");
  if (row.retryPending) return t("sidebar.sessionRowPreview.retry");
  if (state.key === "done" || state.key === "delivered" || state.key === "detached") return t("sidebar.sessionRowPreview.status", { state: stateLabel(row.state), label: state.label });
  return state.label;
}
