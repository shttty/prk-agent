import { useTranslation } from "react-i18next";
import { Fragment, useState } from "react";
import type { PublicExecutionTarget } from "../../../src/gateway/wire/web-types.ts";
import type { SessionRows } from "../../workbench/store/store-types.ts";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import { SessionGroupSection } from "./SessionGroupSection.tsx";
import { canDropSessionToGroup } from "./grouping/can-drop-session-to-group.ts";
import { CLOSED_STATES, closedLast } from "./grouping/closed-last.ts";
import type { OpenDialog, RowContext, SessionAction, SessionGroup, SidebarItem, TargetMap, TreeState } from "./sidebar-types.ts";
import { MAIN_GROUP } from "./sidebar-constants.ts";
import { useSessionDrag } from "./use-session-drag.ts";

type SessionGroupListProps = {
  groups: SessionGroup[]; roots: (list: SidebarItem[]) => SidebarItem[]; ungroupedPresent: boolean; projectView: boolean;
  filtering?: boolean; filterOpenGroups?: Record<string, boolean>; onToggleFilterGroup?: (groupId: string) => void;
  sessions: SessionRows; targetList: PublicExecutionTarget[]; targets: TargetMap; rows: RowContext; tree: TreeState; creating: boolean;
  actions: WorkbenchActions; onOpen: OpenDialog; onSelected: (sessionId: string) => void; onSessionAction: SessionAction; onViewUnreadable: (key: string) => void;
};


/** The grouped list: main first, then (projects view) the ungrouped inbox and the projects, or (instances view) the
 * instances. Groups and closed-session lines fold; in the projects view a row can be dragged onto another group. */
export function SessionGroupList({ groups, roots, ungroupedPresent, projectView, filtering = false, filterOpenGroups, onToggleFilterGroup, sessions, targetList, targets, rows, tree, creating, actions, onOpen, onSelected, onSessionAction, onViewUnreadable }: SessionGroupListProps) {
  const { t } = useTranslation();
  const UNGROUPED_ZONE = { id: "project:ungrouped", name: t("sidebar.sessionGroupList.ungrouped") };
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [openClosed, setOpenClosed] = useState<Record<string, boolean>>({});
  const { draggedSession, dropGroupId, drag, dropProps } = useSessionDrag(actions, sessions);
  const showUngroupedDrop = Boolean(projectView && !rows.projectMutating && !ungroupedPresent && canDropSessionToGroup(draggedSession, UNGROUPED_ZONE));
  const canCreateMain = targetList.some((target) => target.local);
  return groups.map((group) => {
    const top = closedLast(roots(group.sessions));
    const main = group.id === MAIN_GROUP;
    const emptyProject = projectView && !filtering && !main && group.id !== "project:ungrouped" && group.id !== "unreadable-unknown";
    if ((projectView || filtering) && !main && !top.length && !emptyProject) return null;
    const droppable = projectView && !rows.projectMutating && canDropSessionToGroup(draggedSession, group);
    // Main stays permanently open; active filters auto-open matching groups without mutating the user's saved fold state.
    const open = main ? true : filtering ? filterOpenGroups?.[group.id] !== false : openGroups[group.id] !== false;
    const toggleGroup = () => {
      if (main) return;
      if (filtering && onToggleFilterGroup) onToggleFilterGroup(group.id);
      else setOpenGroups((current) => ({ ...current, [group.id]: current[group.id] === false }));
    };
    // Closed rows stay folded unless opened, selected, or expanded to reveal a filtered descendant.
    const closedOpen = filtering ? true : (openClosed[group.id] ?? top.some((item) => item.sessionId === rows.selectedSessionId && CLOSED_STATES.has(item.state)));
    return <Fragment key={group.id}>
      <SessionGroupSection group={group} top={top} projectView={projectView} open={open} onToggle={toggleGroup}
        closedOpen={closedOpen} onToggleClosed={() => setOpenClosed((current) => ({ ...current, [group.id]: !closedOpen }))}
        droppable={droppable} dropTarget={droppable && dropGroupId === group.id} dropProps={dropProps(group, droppable)} canCreateMain={canCreateMain} creating={creating}
        actions={actions} onOpen={onOpen} onCreateMain={() => onOpen("create-main")}
        targets={targets} rows={rows} tree={tree} drag={drag} onSelected={onSelected} onSessionAction={onSessionAction} onViewUnreadable={onViewUnreadable} />
      {main && showUngroupedDrop && (
        <section className="management-group management-drop-ungrouped" data-group="project:ungrouped" data-droppable="true" data-drop-target={dropGroupId === "project:ungrouped" ? "true" : undefined} {...dropProps(UNGROUPED_ZONE, true)}>
          <div className="management-drop-zone-label">{t("sidebar.sessionGroupList.drop")}</div>
        </section>
      )}
    </Fragment>;
  });
}
