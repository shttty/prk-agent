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
  const { sessionId, derivation, configurationIssue, recovery } = sessionRow;
  const issue = configurationIssue ? issueLabel(configurationIssue) : recovery?.status === "unavailable" ? recovery.message : "";
  const task = derivation?.task.trim();
  return <Stack gap={8} data-session-preview={sessionId}>
    <Flex align="baseline" gap={10}>
      <Text size="sm" fw={600} flex={1} miw={0} lineClamp={3}>{sessionLabelById(sessions, sessionId)}</Text>
      <Flex align="center" gap={6} flex="none" data-state={state.key}>
        <StatusDot tone={state.tone} size={7} />
        <Text size="xs">{statusText(sessionRow, state)}</Text>
      </Flex>
    </Flex>
    {issue && <Text size="xs" c="var(--pi-warn)" lineClamp={3}>{issue}</Text>}
    {task && <Text fz={13} c="var(--pi-ink-2)" lineClamp={4}><Text span inherit c="dimmed" mr={8}>任务</Text>{task}</Text>}
    <Flex component="dl" direction="column" gap={4} m={0} pt={8} style={{ borderTop: "1px solid var(--pi-line)" }}>
      <Fact label="来源" value={derivation ? sessionLabelById(sessions, derivation.createdBy) : "独立会话"} />
      <Fact label="管理者" value={derivation?.owner ? sessionLabelById(sessions, derivation.owner) : "用户"} />
      {derivation?.pendingOwner && <Fact label="待接收" value={sessionLabelById(sessions, derivation.pendingOwner)} />}
      {entryLabels && <Fact label="入口" value={entryLabels} />}
      <Fact label="实例" value={sessionTargetLabel(sessionRow, targets)} />
      <Fact label="工作目录" value={sessionRow.cwd || "—"} path />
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

function statusText(row: SessionRow, state: RowState) {
  if (row.asking) return row.blocked ? "等待回答" : `${state.label} · 有待答提问`;
  if (row.blocked) return "等待用户操作";
  if (row.retryPending) return "重试宽限中";
  if (state.key === "done" || state.key === "delivered" || state.key === "detached") return `${stateLabel(row.state)} · ${state.label}`;
  return state.label;
}
