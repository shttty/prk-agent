import { useTranslation } from "react-i18next";
import { ActionIcon, Box, Tooltip } from "@mantine/core";
import { IconMoon, IconServerCog, IconSettings, IconSun } from "@tabler/icons-react";
import { useThemeToggle } from "../../../design-system/theme/use-theme-toggle.ts";

type SystemButtonsProps = { vertical: boolean; themeId: boolean; targetIssue: boolean; onTargets: () => void; onSettings: () => void };

/** Instances (marked while one still needs configuring), light/dark and settings. `themeId`: this copy carries the
 * page's #theme-toggle (the phone's top bar has its own). */
export function SystemButtons({ vertical, themeId, targetIssue, onTargets, onSettings }: SystemButtonsProps) {
  const { t } = useTranslation();
  const toggleTheme = useThemeToggle();
  const position = vertical ? "right" : "top";
  const size = vertical ? 32 : 36;
  const icon = vertical ? 18 : 19;
  return <>
    <Tooltip label={targetIssue ? t("sidebar.systemButtons.issue") : t("sidebar.systemButtons.targets")} position={position}>
      <ActionIcon id="manage-targets" pos="relative" variant="subtle" color="gray" size={size} aria-label={t("sidebar.systemButtons.targetLabel")} onClick={onTargets}>
        <IconServerCog size={icon} stroke={1.75} />
        {/* Notification dot: placed over the icon's corner. */}
        {targetIssue && <Box component="span" className="management-rail-pip" data-attention-pip="warn" data-configuration-issue-pip="" />}
      </ActionIcon>
    </Tooltip>
    <Tooltip label={t("sidebar.systemButtons.theme")} position={position}>
      <ActionIcon id={themeId ? "theme-toggle" : undefined} data-action="toggle-theme" variant="subtle" color="gray" size={size} aria-label={t("sidebar.systemButtons.themeLabel")} onClick={toggleTheme}>
        <IconSun className="light-theme-icon" size={icon} stroke={1.75} /><IconMoon className="dark-theme-icon" size={icon} stroke={1.75} />
      </ActionIcon>
    </Tooltip>
    <Tooltip label={t("sidebar.systemButtons.settings")} position={position}>
      <ActionIcon id="open-settings" variant="subtle" color="gray" size={size} aria-label={t("sidebar.systemButtons.settingsLabel")} onClick={onSettings}><IconSettings size={icon} stroke={1.75} /></ActionIcon>
    </Tooltip>
  </>;
}
