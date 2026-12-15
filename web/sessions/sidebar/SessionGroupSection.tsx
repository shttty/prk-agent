import { useTranslation } from "react-i18next";
import { ActionIcon, Box, Flex, Tooltip } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import type { DragEvent } from "react";
import { UnreadableRow } from "../unreadable/UnreadableRow.tsx";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import { ClosedSessions } from "./ClosedSessions.tsx";
import { GroupHeader } from "./GroupHeader.tsx";
import { InstanceGroupActions } from "./InstanceGroupActions.tsx";
import { ProjectGroupActions } from "./ProjectGroupActions.tsx";
import { SessionRow } from "./SessionRow.tsx";
import { CLOSED_STATES } from "./grouping/closed-last.ts";
import { groupKind } from "./grouping/group-kind.ts";
import { projectPayloadForGroup } from "./grouping/project-payload-for-group.ts";
import type { OpenDialog, RowContext, SessionAction, SessionDrag, SessionGroup, SidebarItem, TargetMap, TreeState } from "./sidebar-types.ts";

type DropHandlers = { onDragOver?: (event: DragEvent) => void; onDragLeave?: (event: DragEvent<HTMLElement>) => void; onDrop?: (event: DragEvent) => void };

type SessionGroupSectionProps = {
  group: SessionGroup; top: SidebarItem[]; projectView: boolean; open: boolean; onToggle: () => void; closedOpen: boolean; onToggleClosed: () => void;
  droppable: boolean; dropTarget: boolean; dropProps: DropHandlers; canCreateMain: boolean; creating: boolean;
  actions: WorkbenchActions; onOpen: OpenDialog; onCreateMain: () => void; targets: TargetMap; rows: RowContext; tree: TreeState; drag: SessionDrag | null;
  onSelected: (sessionId: string) => void; onSessionAction: SessionAction; onViewUnreadable: (key: string) => void;
};

/** One group of the list: its heading with the group's actions, then its top-level rows (closed ones folded into one line). */
export function SessionGroupSection(props: SessionGroupSectionProps) {
  const { t } = useTranslation();
  const { group, top, projectView, open, droppable, rows, targets, tree, drag, onSelected, onSessionAction } = props;
  const kind = groupKind(group, projectView);
  const isMain = kind === "main";
  const expanded = isMain || open;
  const project = projectView ? projectPayloadForGroup(group) : undefined;
  const live = top.filter((item) => !CLOSED_STATES.has(item.state));
  const closed = top.filter((item) => CLOSED_STATES.has(item.state));
  const row = (item: SidebarItem) => item.state === "unreadable"
    ? <UnreadableRow key={item.key} item={item} targets={targets} onOpen={props.onViewUnreadable} />
    : <SessionRow key={item.sessionId} sessionRow={item} targets={targets} rows={rows} onSelected={onSelected} onSessionAction={onSessionAction} projectView={projectView} tree={tree} drag={drag} />;
  const actionsOf = isMain
    ? props.canCreateMain && <Tooltip label={t("sidebar.sessionGroupSection.tooltip")}><ActionIcon data-action="create-main-session" variant="subtle" color="gray" size={24} aria-label={t("sidebar.sessionGroupSection.label")} onClick={props.onCreateMain} disabled={props.creating}><IconPlus size={15} /></ActionIcon></Tooltip>
    : project ? <ProjectGroupActions project={project} empty={top.length === 0} creating={props.creating} onOpen={props.onOpen} />
      : !projectView && <InstanceGroupActions group={group} actions={props.actions} creating={props.creating} onOpen={props.onOpen} />;
  return <section className="management-group" data-group={group.id} data-group-kind={kind === "main" || kind === "ungrouped" || kind === "project" ? kind : undefined}
    data-empty={kind === "project" && top.length === 0 ? "true" : undefined}
    data-droppable={droppable ? "true" : undefined} data-drop-target={props.dropTarget ? "true" : undefined} {...props.dropProps}>
    <Flex align="center" pr={2} mih="var(--tree-row-height)" className={`management-group-header-row${isMain ? " is-static" : ""}`}>
      <GroupHeader group={group} kind={kind} open={expanded} onToggle={props.onToggle} />
      {actionsOf && <Flex align="center" flex="none" className="management-group-actions">{actionsOf}</Flex>}
    </Flex>
    {expanded && top.length > 0 && <Box className="management-group-children">
      {live.map(row)}
      {closed.length > 0 && <ClosedSessions count={closed.length} open={props.closedOpen} onToggle={props.onToggleClosed}>{closed.map(row)}</ClosedSessions>}
    </Box>}
  </section>;
}
