import type { ReactNode } from "react";
import { ActionIcon, Box, Divider, Stack, Tooltip } from "@mantine/core";
import { IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand, IconPlus } from "@tabler/icons-react";
import { RAIL_WIDTH } from "../sidebar-constants.ts";

type SidebarRailProps = { collapsed: boolean; onToggleCollapse: () => void; creating: boolean; onCreate: () => void; viewSwitch: ReactNode; system: ReactNode; connection: ReactNode };

/** Desktop: the sidebar's left rail, there whether or not the list beside it is folded: fold/unfold, new session, the
 * view tabs; instances, theme, settings and the link's dot at the foot. */
export function SidebarRail({ collapsed, onToggleCollapse, creating, onCreate, viewSwitch, system, connection }: SidebarRailProps) {
  const toggleLabel = collapsed ? "展开会话栏" : "收起会话栏";
  return <Stack component="nav" w={RAIL_WIDTH} flex="none" align="center" gap={3} pt={8} pb={10} className="management-rail" aria-label="会话栏">
    <Tooltip label={toggleLabel} position="right">
      <ActionIcon id="toggle-session-sidebar" variant="subtle" color="gray" size={32} aria-label={toggleLabel} aria-expanded={!collapsed} onClick={onToggleCollapse}>
        {collapsed ? <IconLayoutSidebarLeftExpand size={18} stroke={1.75} /> : <IconLayoutSidebarLeftCollapse size={18} stroke={1.75} />}
      </ActionIcon>
    </Tooltip>
    <Tooltip label="新建会话" position="right">
      <ActionIcon id="create-session" className="management-primary-action" variant="default" size={32} aria-label="新建会话" disabled={creating} onClick={onCreate}><IconPlus size={18} stroke={1.75} /></ActionIcon>
    </Tooltip>
    <Divider w={18} my={5} color="var(--pi-line-strong)" />
    {viewSwitch}
    <Box flex={1} />
    {system}
    {connection}
  </Stack>;
}
