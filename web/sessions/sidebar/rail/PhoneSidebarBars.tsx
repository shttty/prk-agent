import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { ActionIcon, Box, Flex } from "@mantine/core";
import { IconX } from "@tabler/icons-react";
import { CreateMenu } from "./CreateMenu.tsx";

type PhoneSidebarTopProps = { creating: boolean; onCreate: () => void; onCreateProject: () => void; onAddTarget: () => void; onClose: () => void; viewSwitch: ReactNode };

/** Phone drawer: the one top row (view tabs, new session/project menu, close); the drawer itself has no title bar. */
export function PhoneSidebarTop({ creating, onCreate, onCreateProject, onAddTarget, onClose, viewSwitch }: PhoneSidebarTopProps) {
  const { t } = useTranslation();
  return <Flex align="center" gap={6} h={58} pl={10} pr={8} flex="none" className="management-phone-bar">
    {viewSwitch}
    <Box flex={1} />
    <CreateMenu mobile creating={creating} onCreate={onCreate} onCreateProject={onCreateProject} onAddTarget={onAddTarget} />
    <ActionIcon data-action="close-sidebar" variant="subtle" color="gray" size={36} aria-label={t("sidebar.phoneSidebarBars.close")} onClick={onClose}><IconX size={19} stroke={1.75} /></ActionIcon>
  </Flex>;
}
