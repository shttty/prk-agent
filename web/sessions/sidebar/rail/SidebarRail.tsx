import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { ActionIcon, Box, Divider, Flex, Tooltip } from "@mantine/core";
import { IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand } from "@tabler/icons-react";
import { RAIL_WIDTH } from "../sidebar-constants.ts";
import { CreateMenu } from "./CreateMenu.tsx";

type SidebarRailProps = { collapsed: boolean; onToggleCollapse: () => void; creating: boolean; onCreate: () => void; onCreateProject: () => void; onAddTarget: () => void; viewSwitch: ReactNode; system: ReactNode; connection: ReactNode };

/** The desktop header becomes a vertical rail when the list folds. */
export function SidebarRail({ collapsed, onToggleCollapse, creating, onCreate, onCreateProject, onAddTarget, viewSwitch, system, connection }: SidebarRailProps) {
  const { t } = useTranslation();
  const toggleLabel = collapsed ? t("sidebar.sidebarRail.expand") : t("sidebar.sidebarRail.collapse");
  return <Flex component="nav" direction={collapsed ? "column" : "row"} w={collapsed ? RAIL_WIDTH : "100%"} h={collapsed ? "100%" : "var(--pi-header-height)"} px={collapsed ? 0 : 10} flex="none" align="center" gap={5} py={8} className="management-rail" aria-label={t("sidebar.sidebarRail.label")}>
    <Tooltip label={toggleLabel} position="right">
      <ActionIcon id="toggle-session-sidebar" variant="subtle" color="gray" size={32} aria-label={toggleLabel} aria-expanded={!collapsed} onClick={onToggleCollapse}>
        {collapsed ? <IconLayoutSidebarLeftExpand size={21} stroke={1.6} /> : <IconLayoutSidebarLeftCollapse size={21} stroke={1.6} />}
      </ActionIcon>
    </Tooltip>
    {!collapsed && <><Box flex={1} />{viewSwitch}</>}
    <CreateMenu creating={creating} onCreate={onCreate} onCreateProject={onCreateProject} onAddTarget={onAddTarget} />
    {collapsed && <>
      <Divider w={18} my={5} color="var(--pi-line-strong)" />
      {viewSwitch}
      <Box flex={1} />
      {system}
      {connection}
    </>}
  </Flex>;
}
