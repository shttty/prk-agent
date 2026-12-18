import { countUnread } from "../../../sessions/sidebar/count-unread.ts";
import { sessionTitle } from "../../../sessions/session-title.ts";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { ActionIcon, Flex, Group, Indicator, Stack, Text, Title, Tooltip, VisuallyHidden } from "@mantine/core";
import { IconLayoutSidebarRight, IconMenu2, IconMoon, IconSun } from "@tabler/icons-react";
import type { WorkbenchState } from "../page-types.ts";
import { AnsiText } from "../../../chat/ansi/AnsiText.jsx";
import { label } from "../../../sessions/details/status-label.js";
import { statusTone } from "../../../sessions/details/status-tone.js";
import StatusDot from "../../../design-system/status-dot/StatusDot.tsx";
import MonitorButton from "../../../monitor/button/MonitorButton.jsx";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.js";
import { useThemeToggle } from "../../../design-system/theme/use-theme-toggle.ts";
import { sessionEntryLabels } from "../../../sessions/entries/session-entry-labels.ts";
import type { SelectedRow } from "../../../workbench/store/store-types.ts";

type TopbarProps = {
  mobile: boolean;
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

/** The page's top bar. Phone: menu, title (eyebrow: bound entries · space/child · instance · project), status, and the panel buttons
 * (reconnect, monitor sheet, workspace, theme; the workspace overlay has its own close button under the same id).
 * Desktop: kept in the DOM, visually hidden (page title and state hooks for assistive tech and tests); the visible
 * heading is the chat column's SessionHeading. */
export function Topbar({ mobile, sessionRow, status, place, sidebarOpen, onOpenSidebar, recoverButton, monitorSheet, onToggleMonitor, workspaceAvailable, workspaceOpen, onToggleWorkspace }: TopbarProps) {
  const { t } = useTranslation();
  const pluginTitle = useWorkbench((state: WorkbenchState) => state.session.extensionUi?.title);
  const entryLabels = useWorkbench((state: WorkbenchState) => sessionEntryLabels(state.entries, sessionRow?.sessionId));
  const unread = useWorkbench((state) => mobile && !sidebarOpen ? countUnread(state.sessions.values()) : 0);
  const onToggleTheme = useThemeToggle();
  const bar = <Flex component="header" className="topbar" mih={mobile ? 58 : 70} px={mobile ? 10 : 24} py={mobile ? 8 : 12} gap={mobile ? 6 : 12} align="center" justify="space-between" wrap="nowrap">
    <Group gap={mobile ? 6 : "sm"} wrap="nowrap" miw={0} className="topbar-leading">
      {mobile && <Indicator color="blue" size={17} offset={5} disabled={!unread} label={unread} zIndex={1} data-unread-count={unread || undefined}>
        <ActionIcon id="open-sidebar" variant="subtle" color="gray" size="lg" aria-label={t("shell.topbar.openSidebar")} aria-description={unread ? t("sidebar.unread.count", { count: unread }) : undefined} aria-expanded={sidebarOpen} onClick={onOpenSidebar}><IconMenu2 size={20} /></ActionIcon>
      </Indicator>}
      <Stack gap={2} miw={0}>
        {sessionRow && <Text className="topbar-eyebrow" size="xs" truncate>{entryLabels && <><span data-session-entry-labels="" title={entryLabels}>{entryLabels}</span>{t("shell.topbar.entrySeparator")}</>}{[sessionRow.main ? "main" : sessionRow.derivation ? t("shell.topbar.child") : "", place, sessionRow.projectName].filter(Boolean).join(t("shell.topbar.factSeparator"))}</Text>}
        <Title order={1} size={mobile ? 18 : 23} fw={500} lh={1.3} ff="var(--pi-font-display)" lineClamp={1} id="topbar-title"><AnsiText text={pluginTitle || (sessionRow ? sessionTitle(sessionRow) : t("shell.topbar.title"))} /></Title>
      </Stack>
    </Group>
    <Group gap={mobile ? "clamp(2px, 10vw - 30px, var(--mantine-spacing-xs))" : "xs"} wrap="nowrap">
      {sessionRow && <Group className="topbar-status" data-status={status} title={t("shell.topbar.status", { status: label(status) })} gap={7} wrap="nowrap" h={mobile ? 26 : 28} px={mobile ? 8 : 11}><StatusDot tone={statusTone(status)} size={7} />{mobile ? null : <span>{label(status)}</span>}</Group>}
      {mobile && recoverButton}
      {mobile && sessionRow && <MonitorButton sessionRow={sessionRow} opened={monitorSheet} onToggle={onToggleMonitor} />}
      {mobile && workspaceAvailable && !workspaceOpen && <Tooltip label={t("shell.topbar.workspace")}><ActionIcon id="toggle-workspace" variant="subtle" color="gray" size="lg" aria-label={t("shell.topbar.expandWorkspace")} aria-expanded={false} onClick={onToggleWorkspace}><IconLayoutSidebarRight size={19} /></ActionIcon></Tooltip>}
      {mobile && <Tooltip label={t("shell.topbar.themeTooltip")}><ActionIcon id="theme-toggle" variant="subtle" color="gray" size="lg" aria-label={t("shell.topbar.themeLabel")} onClick={onToggleTheme}><IconSun className="light-theme-icon" size={19} /><IconMoon className="dark-theme-icon" size={19} /></ActionIcon></Tooltip>}
    </Group>
  </Flex>;
  return mobile ? bar : <VisuallyHidden>{bar}</VisuallyHidden>;
}
