import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { ActionIcon, Box, Divider, Stack, Tooltip } from "@mantine/core";
import { IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand } from "@tabler/icons-react";
import { RAIL_WIDTH } from "../sidebar-constants.ts";
import { CreateMenu } from "./CreateMenu.tsx";

type SidebarRailProps = { collapsed: boolean; onToggleCollapse: () => void; creating: boolean; onCreate: () => void; onCreateProject: () => void; onAddTarget: () => void; viewSwitch: ReactNode; system: ReactNode; connection: ReactNode };

/** Desktop: the sidebar's left rail, there whether or not the list beside it is folded: fold/unfold, new session, the
 * view tabs; instances, theme, settings and the link's dot at the foot. */
export function SidebarRail({ collapsed, onToggleCollapse, creating, onCreate, onCreateProject, onAddTarget, viewSwitch, system, connection }: SidebarRailProps) {
  const { t } = useTranslation();
  const toggleLabel = collapsed ? t("sidebar.sidebarRail.expand") : t("sidebar.sidebarRail.collapse");
  return <Stack component="nav" w={RAIL_WIDTH} flex="none" align="center" gap={3} pt={8} pb={10} className="management-rail" aria-label={t("sidebar.sidebarRail.label")}>
    <Tooltip label={toggleLabel} position="right">
      <ActionIcon id="toggle-session-sidebar" variant="subtle" color="gray" size={32} aria-label={toggleLabel} aria-expanded={!collapsed} onClick={onToggleCollapse}>
        {collapsed ? <IconLayoutSidebarLeftExpand size={18} stroke={1.75} /> : <IconLayoutSidebarLeftCollapse size={18} stroke={1.75} />}
      </ActionIcon>
    </Tooltip>
    <CreateMenu creating={creating} onCreate={onCreate} onCreateProject={onCreateProject} onAddTarget={onAddTarget} />
    <Divider w={18} my={5} color="var(--pi-line-strong)" />
    {viewSwitch}
    <Box flex={1} />
    {system}
    {connection}
  </Stack>;
}
