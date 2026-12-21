import { TelemetryMark } from "./TelemetryMark.tsx";
import { sessionTitle } from "../../../sessions/session-title.ts";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { ActionIcon, Flex, Group, Stack, Text, Title, Tooltip, VisuallyHidden } from "@mantine/core";
import { IconLayoutSidebarRight, IconMenu2 } from "@tabler/icons-react";
import type { WorkbenchState } from "../page-types.ts";
import { AnsiText } from "../../../chat/ansi/AnsiText.jsx";
import { label } from "../../../sessions/details/status-label.js";
import { statusTone } from "../../../sessions/details/status-tone.js";
import StatusDot from "../../../design-system/status-dot/StatusDot.tsx";
import MonitorButton from "../../../monitor/button/MonitorButton.jsx";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.js";
import { sessionEntryLabels } from "../../../sessions/entries/session-entry-labels.ts";
import type { SelectedRow } from "../../../workbench/store/store-types.ts";

type TopbarProps = {
  titleMenu: ReactNode; mobile: boolean;
  sessionRow: SelectedRow | undefined;
  status: string | undefined;
  place: string;
  sidebarOpen: boolean;
  onOpenSidebar: () => void;
  recoverButton: ReactNode;
  monitorSheet: boolean;
  onToggleMonitor: () => void;
  workspaceAvailable: boolean;
  workspaceOpen: boolean;
  onToggleWorkspace: () => void;
};

/** Phone: session menu and context, reconnect, monitor sheet and workspace.
 * Desktop: kept in the DOM, visually hidden (page title and state hooks for assistive tech and tests); the visible
 * heading is the chat column's SessionHeading. */
export function Topbar({ titleMenu, mobile, sessionRow, status, place, sidebarOpen, onOpenSidebar, recoverButton, monitorSheet, onToggleMonitor, workspaceAvailable, workspaceOpen, onToggleWorkspace }: TopbarProps) {
  const { t } = useTranslation();
  const pluginTitle = useWorkbench((state: WorkbenchState) => state.session.extensionUi?.title);
  const entryLabels = useWorkbench((state: WorkbenchState) => sessionEntryLabels(state.entries, sessionRow?.sessionId));
  const role = sessionRow?.main ? "main" : sessionRow?.derivation ? t("shell.topbar.child") : "";
  const facts = mobile
    ? [place, sessionRow?.projectName, role].filter(Boolean).join(t("shell.topbar.factSeparator"))
    : [role, place, sessionRow?.projectName].filter(Boolean).join(t("shell.topbar.entrySeparator"));
  const bar = <Flex component="header" className="topbar" mih={mobile ? "var(--topbar-height,67px)" : 70} px={mobile ? 9 : 24} py={mobile ? 0 : 12} gap={mobile ? "var(--topbar-gap,7px)" : 12} align="center" justify="space-between" wrap="nowrap">
    <Group gap={mobile ? "var(--topbar-gap,7px)" : "sm"} wrap="nowrap" miw={0} className="topbar-leading">
      {mobile && <ActionIcon id="open-sidebar" variant="subtle" color="gray" size="lg" aria-label={t("shell.topbar.openSidebar")} aria-expanded={sidebarOpen} onClick={onOpenSidebar}><IconMenu2 size={21} stroke={1.58} /></ActionIcon>}
      <Stack gap={mobile ? 1 : 2} miw={0}>
        {sessionRow && <Group gap={mobile ? 9 : 7} wrap="nowrap" miw={0} className="topbar-eyebrow">
          <Group className="topbar-status" ml={mobile ? 1 : 0} data-status={status} role="img" aria-label={t("shell.topbar.status", { status: label(status) })} title={label(status)} gap={7} wrap="nowrap" flex="none"><StatusDot tone={statusTone(status)} size={7} />{!mobile && <span>{label(status)}</span>}</Group>
          <Text fz={mobile ? 11.8 : "xs"} fw={mobile ? 450 : undefined} lh={mobile ? 1.4 : undefined} truncate>{entryLabels && <><span data-session-entry-labels="" title={entryLabels}>{entryLabels}</span>{t("shell.topbar.entrySeparator")}</>}{facts}</Text>
        </Group>}
        <Title order={1} size={mobile ? 15 : 23} fw={mobile ? 560 : 500} lh={mobile ? 1.4 : 1.3} ff="var(--pi-font-ui)" id="topbar-title">{mobile && titleMenu ? titleMenu : <AnsiText text={pluginTitle || (sessionRow ? sessionTitle(sessionRow) : t("shell.topbar.title"))} />}</Title>
      </Stack>
    </Group>
    <Group gap={mobile ? "var(--topbar-actions-gap,1px)" : "xs"} flex="none" wrap="nowrap">
      {mobile && <TelemetryMark mobile />}
      {mobile && recoverButton}
      {mobile && sessionRow && <MonitorButton sessionRow={sessionRow} opened={monitorSheet} onToggle={onToggleMonitor} />}
      {mobile && workspaceAvailable && !workspaceOpen && <Tooltip label={t("shell.topbar.workspace")}><ActionIcon id="toggle-workspace" variant="subtle" color="gray" size="lg" aria-label={t("shell.topbar.expandWorkspace")} aria-expanded={false} onClick={onToggleWorkspace}><IconLayoutSidebarRight size={21} stroke={1.58} /></ActionIcon></Tooltip>}
    </Group>
  </Flex>;
  return mobile ? bar : <><VisuallyHidden>{bar}</VisuallyHidden>{!sessionRow && <TelemetryMark />}</>;
}
