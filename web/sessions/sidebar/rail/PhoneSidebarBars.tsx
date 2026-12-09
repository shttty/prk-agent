import type { ReactNode } from "react";
import { ActionIcon, Box, Flex } from "@mantine/core";
import { IconPlus, IconX } from "@tabler/icons-react";

type PhoneSidebarTopProps = { creating: boolean; onCreate: () => void; onClose: () => void; viewSwitch: ReactNode };

/** Phone drawer: the one top row (view tabs, new session, close); the drawer itself has no title bar. */
export function PhoneSidebarTop({ creating, onCreate, onClose, viewSwitch }: PhoneSidebarTopProps) {
  return <Flex align="center" gap={6} h={50} pl={10} pr={8} flex="none" className="management-phone-bar">
    {viewSwitch}
    <Box flex={1} />
    <ActionIcon id="create-session" className="management-primary-action" variant="default" size={36} aria-label="新建会话" disabled={creating} onClick={onCreate}><IconPlus size={19} stroke={1.75} /></ActionIcon>
    <ActionIcon data-action="close-sidebar" variant="subtle" color="gray" size={36} aria-label="关闭会话列表" onClick={onClose}><IconX size={19} stroke={1.75} /></ActionIcon>
  </Flex>;
}
