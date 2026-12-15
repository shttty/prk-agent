import { useTranslation } from "react-i18next";
import { Box, Flex, Text, UnstyledButton } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { sessionTargetLabel } from "../sidebar/labels/session-target-label.ts";
import { TREE_CARET, TREE_MARKER, TREE_ROW_INSET } from "../sidebar/sidebar-constants.ts";
import type { TargetMap, UnreadableItem } from "../sidebar/sidebar-types.ts";
import "../sidebar/session-row.css";
import "./unreadable.css";

type UnreadableRowProps = { item: UnreadableItem; targets: TargetMap; onOpen: (key: string) => void };

/** Sidebar row of a session whose data cannot be read: same place as a session row, a warning where the dot goes; it
 * only opens the reason (no chat, no menu). */
export function UnreadableRow({ item, targets, onOpen }: UnreadableRowProps) {
  const { t } = useTranslation();
  const issue = item.unreadable;
  const where = issue.location === "active" ? `\n${sessionTargetLabel(item, targets)}` : "";
  return (
    <div className="management-tree-node">
      <Flex align="center" ps={TREE_ROW_INSET} pe={8} mih="var(--tree-row-height)" data-status="unreadable" data-session-file={issue.sessionFile} data-session-id={issue.sessionId || undefined} className="management-session-row is-unreadable">
        <Box w={TREE_CARET} flex="none" />
        <UnstyledButton className="management-session-select" flex={1} miw={0} aria-haspopup="dialog" title={t("unreadable.unreadableRow.reason", { reason: issue.reason, where })} onClick={() => onOpen(issue.key)}>
          <Flex align="center" miw={0}>
            <Flex w={TREE_MARKER} justify="center" flex="none" mr="var(--tree-label-gap)" data-state="unreadable" role="img" aria-label={t("unreadable.unreadableRow.label")}>
              <IconAlertTriangle className="management-unreadable-mark" data-unreadable-warning="true" size={14} stroke={2} aria-hidden="true" />
            </Flex>
            <Text component="span" truncate="end" miw={0} className="management-session-title">{item.label}</Text>
          </Flex>
        </UnstyledButton>
      </Flex>
    </div>
  );
}
