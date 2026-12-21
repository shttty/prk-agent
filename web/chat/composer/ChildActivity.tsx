import { useTranslation } from "react-i18next";
import { Group, Stack, Text, UnstyledButton } from "@mantine/core";
import { IconChevronRight, IconGitFork } from "@tabler/icons-react";
import { useMemo } from "react";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { childSessions } from "../../monitor/readings/child-sessions.ts";
import { childrenSummary } from "../../monitor/readings/children-summary.ts";
import { IN_FLIGHT } from "../../sessions/children/in-flight.ts";
import { RunTime } from "../../sessions/children/RunTime.tsx";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import { formatElapsed } from "../transcript/tool-calls/format-elapsed.ts";
import { useTicker } from "../transcript/tool-calls/use-ticker.ts";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import { ActivityPopover } from "./ActivityPopover.tsx";

export function ChildActivity({ actions, band }: { actions: ChatActions; band: boolean }) {
  const { t } = useTranslation();
  const owner = useWorkbench((state) => state.selectedSessionId);
  const sessions = useWorkbench((state) => state.sessions);
  const targets = useWorkbench((state) => state.targets);
  const children = useMemo(() => owner ? childSessions(sessions, owner, targets) : [], [sessions, targets, owner]);
  const active = children.find(({ state }) => IN_FLIGHT.has(state.key) || state.key === "compacting");
  const now = useTicker(Boolean(active));
  if (!children.length) return null;
  const { text, counts } = childrenSummary(children);
  const first = children.find(({ state }) => state.key === "blocked" || state.key === "stopped") ?? active ?? children[0];
  const delivered = counts.delivered ?? 0;
  return <ActivityPopover name="children" label={`${t("monitor.children.label")} ${text}`} trigger={<>
    {!band && <IconGitFork size={16} />}
    {band && first && <Group component="span" className="pi-child-chip" gap={6} wrap="nowrap" miw={0}>
      <StatusDot tone={first.state.tone} size={7} />
      <Text span truncate fz={13}>{first.label}</Text>
      {first === active && first.startedAt !== undefined && <time>{formatElapsed(now - first.startedAt)}</time>}
    </Group>}
    {band ? delivered > 0 && first?.state.key !== "delivered" && <span className="pi-child-chip"><StatusDot tone="ok" size={7} />{delivered}</span>
      : <><StatusDot tone={first?.state.tone ?? "idle"} size={7} />{children.length}</>}
    {band && <IconChevronRight size={14} />}
  </>}>
    {(close) => <Stack gap={2}>
      {children.map((child) => <UnstyledButton type="button" key={child.sessionId} data-child-id={child.sessionId} data-state={child.state.key}
        onClick={() => close(() => { void actions.selectSession(child.sessionId); })}>
        <Group gap={7} wrap="nowrap" mih={44}>
          <StatusDot tone={child.state.tone} size={7} />
          <Text span size="sm" flex={1} miw={0} truncate title={child.label}>{child.label}</Text>
          <Text span size="xs" c="dimmed">{child.state.label}<RunTime startedAt={child.startedAt} finishedAt={child.finishedAt} delivered={child.state.key === "delivered"} now={now} /></Text>
          <IconChevronRight size={14} />
        </Group>
      </UnstyledButton>)}
    </Stack>}
  </ActivityPopover>;
}
