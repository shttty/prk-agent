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

/** A group's fold button: caret, the icon of what the group is, its name, an instance's configuration mark and, folded, the summary of its sessions. */
export function GroupHeader({ group, kind, open, onToggle }: GroupHeaderProps) {
  const issue = group.target?.configurationIssue;
  return <Flex component={UnstyledButton} align="center" flex={1} miw={0} pl={TREE_ROW_INSET} className="management-group-header" data-action="toggle-session-group" onClick={onToggle} aria-expanded={open}
    title={(kind === "project" && projectCreatedTitle(group.created)) || GROUP_KIND_LABELS[kind]}>
    <Flex w={TREE_CARET} justify="center" flex="none"><IconChevronRight className="management-group-caret" size={12} stroke={2.2} aria-hidden="true" /></Flex>
    <Flex w={TREE_MARKER} justify="center" flex="none" mr="var(--tree-label-gap)"><GroupIcon kind={kind} /></Flex>
    <Text component="span" truncate="end" miw={0} className="management-group-name">{group.name}</Text>
    {issue && <IconAlertTriangle className="management-group-issue" data-configuration-issue={issue.code} size={14} stroke={2} role="img" aria-label={issueLabel(issue)} title={`${issueLabel(issue)}：在实例设置中补全`} />}
    {!open && <FoldSummary items={group.sessions} />}
  </Flex>;
}
