import { useTranslation } from "react-i18next";
import { Flex, Text, UnstyledButton } from "@mantine/core";
import { IconAlertTriangle, IconChevronRight } from "@tabler/icons-react";
import { issueLabel } from "../../instances/configuration-issue/issue-label.ts";
import { FoldSummary } from "./FoldSummary.tsx";
import { GROUP_KIND_LABELS, GroupIcon } from "./GroupIcon.tsx";
import type { GroupKind } from "./grouping/group-kind.ts";
import { projectCreatedTitle } from "./project-created-title.ts";
import type { SessionGroup } from "./sidebar-types.ts";
import { TREE_CARET, TREE_MARKER, TREE_ROW_INSET } from "./sidebar-constants.ts";

type GroupHeaderProps = { group: SessionGroup; kind: GroupKind; open: boolean; onToggle: () => void };

/** A group's heading: static top-level hub bar for main (always expanded, with subtle count), or a fold button for projects and instances. */
export function GroupHeader({ group, kind, open, onToggle }: GroupHeaderProps) {
  const { t } = useTranslation();
  if (kind === "main") {
    return <Flex align="center" flex={1} miw={0} pl={TREE_ROW_INSET + 2} className="management-group-header is-static" title={t(GROUP_KIND_LABELS.main)}>
      <Flex w={TREE_MARKER} justify="center" flex="none" mr="var(--tree-label-gap)"><GroupIcon kind="main" /></Flex>
      <Text component="span" truncate="end" miw={0} className="management-group-name">{group.name}</Text>
      {group.sessions.length > 0 && <Text component="span" ml={6} flex="none" className="management-group-count" data-main-count={group.sessions.length}>{group.sessions.length}</Text>}
    </Flex>;
  }
  const issue = group.target?.configurationIssue;
  return <Flex component={UnstyledButton} align="center" flex={1} miw={0} pl={TREE_ROW_INSET} className="management-group-header" data-action="toggle-session-group" onClick={onToggle} aria-expanded={open}
    title={(kind === "project" && projectCreatedTitle(group.created)) || t(GROUP_KIND_LABELS[kind])}>
    <Flex w={TREE_CARET} justify="center" flex="none"><IconChevronRight className="management-group-caret" size={12} stroke={2.2} aria-hidden="true" /></Flex>
    <Flex w={TREE_MARKER} justify="center" flex="none" mr="var(--tree-label-gap)"><GroupIcon kind={kind} /></Flex>
    <Text component="span" truncate="end" miw={0} className="management-group-name">{group.name}</Text>
    {issue && <IconAlertTriangle className="management-group-issue" data-configuration-issue={issue.code} size={14} stroke={2} role="img" aria-label={issueLabel(issue)} title={t("sidebar.groupHeader.issue", { issue: issueLabel(issue) })} />}
    {!open && <FoldSummary items={group.sessions} />}
  </Flex>;
}
