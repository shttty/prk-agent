import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { Flex, Text, UnstyledButton } from "@mantine/core";
import { IconChevronRight } from "@tabler/icons-react";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import { TREE_CARET, TREE_MARKER, TREE_ROW_INSET } from "./sidebar-constants.ts";

type ClosedSessionsProps = { count: number; open: boolean; onToggle: () => void; children: ReactNode };

/** A group's closed sessions, gathered under one "N 个已关闭" line that unfolds them. */
export function ClosedSessions({ count, open, onToggle, children }: ClosedSessionsProps) {
  const { t } = useTranslation();
  return <>
    <Flex component={UnstyledButton} align="center" w="100%" pl={TREE_ROW_INSET} mih="var(--tree-row-height)" className="management-closed-toggle" data-action="toggle-closed-sessions" data-closed-count={count} aria-expanded={open} onClick={onToggle}>
      <Flex w={TREE_CARET} justify="center" flex="none"><IconChevronRight className="management-group-caret" size={12} stroke={2.2} aria-hidden="true" /></Flex>
      <Flex w={TREE_MARKER} justify="center" flex="none" mr="var(--tree-label-gap)"><StatusDot tone="idle" size={6} /></Flex>
      <Text component="span" inherit>{t("sidebar.closedSessions.count", { count })}</Text>
    </Flex>
    {open && children}
  </>;
}
