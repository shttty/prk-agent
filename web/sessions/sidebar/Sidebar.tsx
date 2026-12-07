import { Fragment, memo, useCallback, useMemo, useState, type MouseEvent } from "react";
import { ActionIcon, Box, Button, Flex, Group, SegmentedControl, Text, Tooltip } from "@mantine/core";
import { IconLayoutSidebarLeftCollapse, IconPlus, IconServer2 } from "@tabler/icons-react";
import type { PublicExecutionTarget } from "../../../src/gateway/wire/web-types.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import type { SessionRows } from "../../workbench/store/store-types.ts";
import type { UnreadableSession } from "../../workbench/payloads/payload-types.ts";
import { UnreadableReason } from "../unreadable/UnreadableReason.tsx";
import { UnreadableRow } from "../unreadable/UnreadableRow.tsx";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import { GroupHeader } from "./GroupHeader.tsx";
import { InstanceGroupActions } from "./InstanceGroupActions.tsx";
import { ProjectGroupActions } from "./ProjectGroupActions.tsx";
import { SessionRow } from "./SessionRow.tsx";
import { SidebarFooter } from "./SidebarFooter.tsx";
import { canDropSessionToGroup } from "./grouping/can-drop-session-to-group.ts";
import { closedLast } from "./grouping/closed-last.ts";
import { highestUnder } from "./grouping/highest-under.ts";
import { projectPayloadForGroup } from "./grouping/project-payload-for-group.ts";
import { sessionProjectGroup } from "./grouping/session-project-group.ts";
import type { OpenDialog, RowContext, SessionAction } from "./sidebar-types.ts";
import { MAIN_GROUP } from "./sidebar-constants.ts";
import { useSessionDrag } from "./use-session-drag.ts";
import { useSidebarGroups } from "./use-sidebar-groups.ts";
import "./sidebar.css";
import "./tree-lines.css";
import "./group-header.css";
import "./badges.css";
import type { WorkbenchState } from "../../workbench/store/store-types.ts";

type SidebarProps = {
  actions: WorkbenchActions;
  onCollapse?: (event: MouseEvent<HTMLElement>) => void;
  themeToggle: boolean;
  onOpen: OpenDialog;
  onSettings: () => void;
  onSelected: (sessionId: string) => void;
  onSessionAction: SessionAction;
};

/** Session list region: subscribes to the fields below only, so stream deltas, typing and telemetry leave it alone. */
export const Sidebar = memo(function Sidebar({ actions, onCollapse, themeToggle, onOpen, onSettings, onSelected, onSessionAction }: SidebarProps) {
  const viewMode: WorkbenchState["viewMode"] = useWorkbench((state: WorkbenchState) => state.viewMode);
  const sessions: SessionRows = useWorkbench((state: WorkbenchState) => state.sessions);
  const targetList: PublicExecutionTarget[] = useWorkbench((state: WorkbenchState) => state.targets);
  const unreadableSessions: UnreadableSession[] = useWorkbench((state: WorkbenchState) => state.unreadableSessions);
  const selectedSessionId: string | null = useWorkbench((state: WorkbenchState) => state.selectedSessionId);
  const service: WorkbenchState["service"] = useWorkbench((state: WorkbenchState) => state.service);
  const creating = useWorkbench((state: WorkbenchState) => state.pending.has("creating"));
  // Row menus: which session actions are in flight (SessionRow reads only these).
  const entries = useWorkbench((state: WorkbenchState) => state.entries);
  const bindEntry = useCallback(async (entryId: string, sessionId: string) => {
    try {
      await actions.api.post(`/entries/${encodeURIComponent(entryId)}/bind`, { sessionId });
    } catch (error) {
      actions.setNotice(error instanceof Error ? error.message : "入口绑定失败。", "error");
    }
  }, [actions]);
  const nativeActionPending = useWorkbench((state: WorkbenchState) => state.session.pending.has("nativeActionPending"));
  const renaming = useWorkbench((state: WorkbenchState) => state.session.pending.has("renaming"));
  const sessionManaging = useWorkbench((state: WorkbenchState) => state.session.pending.has("sessionManaging"));
  const recovering = useWorkbench((state: WorkbenchState) => state.session.pending.has("recovering"));
  const archiving = useWorkbench((state: WorkbenchState) => state.session.pending.has("archiving"));
  const projectMutating = useWorkbench((state: WorkbenchState) => state.pending.has("projectMutating"));
  const rowContext = useMemo<RowContext>(() => ({ sessions, selectedSessionId, entries, bindEntry, nativeActionPending, renaming, sessionManaging, recovering, archiving, projectMutating }),
    [sessions, selectedSessionId, entries, bindEntry, nativeActionPending, renaming, sessionManaging, recovering, archiving, projectMutating]);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [viewingUnreadable, setViewingUnreadable] = useState<string | null>(null);
  const projectView = viewMode === "projects";
  const { draggedSession, dropGroupId, drag, dropProps } = useSessionDrag(actions, sessions);
  const { tree, targets, groups, roots, treeSize, sessionCount, ungroupedPresent } = useSidebarGroups(sessions, targetList, unreadableSessions, projectView);
  const showUngroupedDrop = Boolean(projectView && draggedSession && !ungroupedPresent && sessionProjectGroup(draggedSession) !== "project:ungrouped");
  const toggle = (id: string) => setOpenGroups((current) => ({ ...current, [id]: current[id] === false }));
  const ungroupedZone = { id: "project:ungrouped", name: "未归类" };

  return (
    <Flex component="aside" direction="column" className="management-sidebar" aria-label="实例与会话列表">
      <Flex align="center" gap={10} px={8} pb={16}>
        <span className="management-brand-mark" aria-hidden="true" />
        <span className="management-brand-name">PI WORKBENCH</span>
        {onCollapse && <Tooltip label="收起会话栏"><ActionIcon ml="auto" my={-4} id="toggle-session-sidebar" variant="subtle" color="gray" size="sm" aria-label="收起会话栏" aria-expanded="true" onClick={onCollapse}><IconLayoutSidebarLeftCollapse size={17} /></ActionIcon></Tooltip>}
      </Flex>
      <Group gap={6} wrap="nowrap" className="management-sidebar-heading">
        <Button id="create-session" flex={1} className="management-primary-action" variant="filled" leftSection={<IconPlus size={16} />} onClick={() => onOpen("create")} disabled={creating}>新建会话</Button>
        <Button id="manage-targets" variant="default" leftSection={<IconServer2 size={15} />} onClick={() => onOpen("targets")}>实例</Button>
      </Group>
      <SegmentedControl
        id="management-view-switch"
        className="management-view-switch"
        fullWidth
        size="xs"
        mt="sm"
        value={viewMode}
        onChange={(value) => actions.setViewMode(value)}
        data={[{ label: "实例", value: "instances" }, { label: "项目", value: "projects" }]}
      />
      <Flex align="center" justify="space-between" mt={18} mb={4} mx={8} className="management-list-heading">
        <span>{projectView ? "项目与会话" : "实例与会话"}</span>
        <span className="management-count">{sessionCount}</span>
      </Flex>
      <Box flex={1} mih={0} className="management-sidebar-list" data-session-list="" aria-label={projectView ? "按项目分组的会话" : "按实例分组的会话"}>
        {groups.length === 1 && !sessionCount && <Text size="sm" c="dimmed" px="xs" py="md">{service === "error" ? "无法读取会话列表。" : "暂无会话。"}</Text>}
        {groups.map((group) => {
          const top = closedLast(roots(group.sessions));
          const main = group.id === MAIN_GROUP;
          if (projectView && !main && !top.length) return null;
          const ungrouped = projectView && group.id === "project:ungrouped";
          const project = projectView ? projectPayloadForGroup(group) : undefined;
          const open = openGroups[group.id] !== false;
          const droppable = projectView && canDropSessionToGroup(draggedSession, group);
          return (
            <Fragment key={group.id}>
              <section
                className="management-group"
                data-group={group.id}
                data-group-kind={main ? "main" : ungrouped ? "ungrouped" : project ? "project" : undefined}
                data-droppable={droppable ? "true" : undefined}
                data-drop-target={droppable && dropGroupId === group.id ? "true" : undefined}
                {...dropProps(group, droppable)}
              >
                <Flex align="center" gap={2} mr={2} pl="var(--tree-row-inset)" pr={4} className="management-group-header-row">
                  <GroupHeader group={group} project={project} open={open} onToggle={() => toggle(group.id)} count={project && open ? undefined : treeSize(top)} state={!open && highestUnder(group.sessions.filter((item) => item.state !== "unreadable"))} />
                  {main ? targetList.some((target) => target.local) && <Tooltip label="新建 main 会话">
                    <ActionIcon data-action="create-main-session" variant="subtle" color="gray" size="sm" aria-label="新建 main 会话" onClick={() => { setOpenGroups((current) => ({ ...current, [MAIN_GROUP]: true })); onOpen("create-main"); }} disabled={creating}><IconPlus size={16} /></ActionIcon>
                  </Tooltip> : project ? <ProjectGroupActions project={project} creating={creating} onOpen={onOpen} /> : !projectView && <InstanceGroupActions group={group} actions={actions} creating={creating} onOpen={onOpen} />}
                </Flex>
                {open && <div className={`management-group-children${project ? " management-tree-branch" : ""}`}>
                  {top.map((item) => item.state === "unreadable"
                    ? <UnreadableRow key={item.key} item={item} targets={targets} onOpen={setViewingUnreadable} />
                    : <SessionRow key={item.sessionId} sessionRow={item} targets={targets} rows={rowContext} onSelected={onSelected} onSessionAction={onSessionAction} projectView={projectView} tree={tree} drag={projectView ? drag : null} />)}
                </div>}
              </section>
              {main && showUngroupedDrop && (
                <section
                  className="management-group management-drop-ungrouped"
                  data-group="project:ungrouped"
                  data-droppable="true"
                  data-drop-target={dropGroupId === "project:ungrouped" ? "true" : undefined}
                  {...dropProps(ungroupedZone, true)}
                >
                  <div className="management-drop-zone-label">拖到此处移出项目（未归类）</div>
                </section>
              )}
            </Fragment>
          );
        })}
      </Box>
      <SidebarFooter themeToggle={themeToggle} onSettings={onSettings} />
      <UnreadableReason issue={unreadableSessions.find((issue) => issue.key === viewingUnreadable)} onClose={() => setViewingUnreadable(null)} />
    </Flex>
  );
});
