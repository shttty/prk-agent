import { useTranslation } from "react-i18next";
import { ActionIcon, Box, Button, Tooltip } from "@mantine/core";
import { IconArchive, IconMoon, IconServerCog, IconSettings, IconSun } from "@tabler/icons-react";
import { useThemeToggle } from "../../../design-system/theme/use-theme-toggle.ts";

type SystemButtonsProps = { vertical: boolean; themeId: boolean; targetIssue: boolean; onArchive?: () => void; onTargets: () => void; onSettings: () => void };

/** Instances (marked while one still needs configuring), light/dark and settings. `themeId`: this copy carries the
 * page's #theme-toggle (the phone's top bar has its own). */
export function SystemButtons({ vertical, themeId, targetIssue, onArchive, onTargets, onSettings }: SystemButtonsProps) {
  const { t } = useTranslation();
  const toggleTheme = useThemeToggle();
  const position = vertical ? "right" : "top";
  const size = vertical ? 32 : 36;
  const icon = vertical ? 18 : 19;
  return <>
    {onArchive && <Button variant="subtle" color="gray" size="xs" px={6} mr="auto" leftSection={<IconArchive size={18} stroke={1.6} />} data-action="show-archive" onClick={onArchive}>{t("settings.sections.archive")}</Button>}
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
