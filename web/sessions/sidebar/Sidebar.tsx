import { useTranslation } from "react-i18next";
import { memo, useCallback, useMemo, useState, type KeyboardEvent } from "react";
import { Flex } from "@mantine/core";
import type { ProjectSnapshot, PublicExecutionTarget } from "../../../src/gateway/wire/web-types.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import type { SessionRows, WorkbenchState } from "../../workbench/store/store-types.ts";
import type { UnreadableSession } from "../../workbench/payloads/payload-types.ts";
import { UnreadableReason } from "../unreadable/UnreadableReason.tsx";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import { ConnectionDot } from "./connection/ConnectionDot.tsx";
import { useSidebarConnection } from "./connection/use-sidebar-connection.ts";
import { foldCounts } from "./grouping/fold-counts.ts";
import { PhoneSidebarFoot } from "./rail/PhoneSidebarFoot.tsx";
import { PhoneSidebarTop } from "./rail/PhoneSidebarBars.tsx";
import { SidebarRail } from "./rail/SidebarRail.tsx";
import { SystemButtons } from "./rail/SystemButtons.tsx";
import { ViewSwitch } from "./rail/ViewSwitch.tsx";
import { SidebarPanel } from "./SidebarPanel.tsx";
import type { OpenDialog, RowContext, SessionAction } from "./sidebar-types.ts";
import { useSearchShortcut } from "./search/use-search-shortcut.ts";
import "./sidebar.css";
import "./tree-lines.css";
import "./group-header.css";
import "./badges.css";

type SidebarProps = {
  actions: WorkbenchActions;
  /** Phone: the drawer's content (top bar with close, list, foot bar); desktop: the rail and, unless `collapsed`, the list. */
  mobile: boolean;
  compact: boolean;
  collapsed: boolean;
  /** Desktop: keeps SidebarPanel mounted through the drawer close transition before unmounting. */
  panelMounted?: boolean;
  onToggleCollapse: () => void;
  onClose: () => void;
  onOpen: OpenDialog;
  onSettings: () => void;
  onSelected: (sessionId: string) => void;
  onSessionAction: SessionAction;
};

/** Session sidebar: subscribes to the fields below only, so stream deltas, typing and telemetry leave it alone. */
export const Sidebar = memo(function Sidebar({ actions, mobile, compact, collapsed, panelMounted = !collapsed, onToggleCollapse, onClose, onOpen, onSettings, onSelected, onSessionAction }: SidebarProps) {
  const { t } = useTranslation();
  const viewMode: WorkbenchState["viewMode"] = useWorkbench((state: WorkbenchState) => state.viewMode);
  const sessions: SessionRows = useWorkbench((state: WorkbenchState) => state.sessions);
  const targetList: PublicExecutionTarget[] = useWorkbench((state: WorkbenchState) => state.targets);
  const projects: ProjectSnapshot[] = useWorkbench((state: WorkbenchState) => state.projects);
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
      actions.setNotice(error instanceof Error ? error.message : t("sidebar.sidebar.failed"), "error");
    }
  }, [actions, t]);
  const nativeActionPending = useWorkbench((state: WorkbenchState) => state.session.pending.has("nativeActionPending"));
  const renaming = useWorkbench((state: WorkbenchState) => state.session.pending.has("renaming"));
  const sessionManaging = useWorkbench((state: WorkbenchState) => state.session.pending.has("sessionManaging"));
  const recovering = useWorkbench((state: WorkbenchState) => state.session.pending.has("recovering"));
  const archiving = useWorkbench((state: WorkbenchState) => state.session.pending.has("archiving"));
  const projectMutating = useWorkbench((state: WorkbenchState) => state.pending.has("projectMutating"));
  const rowContext = useMemo<RowContext>(() => ({ sessions, selectedSessionId, entries, bindEntry, nativeActionPending, renaming, sessionManaging, recovering, archiving, projectMutating }),
    [sessions, selectedSessionId, entries, bindEntry, nativeActionPending, renaming, sessionManaging, recovering, archiving, projectMutating]);
  const [viewingUnreadable, setViewingUnreadable] = useState<string | null>(null);
  const connection = useSidebarConnection();
  const statusCounts = useMemo(() => foldCounts(sessions.values(), true), [sessions]);
  const projectView = viewMode === "projects";
  const showList = mobile || !collapsed;
  useSearchShortcut(!mobile && (compact || !collapsed), compact && collapsed ? onToggleCollapse : undefined);
  const stoppedCount = statusCounts.find((entry) => entry.key === "stopped")?.count ?? 0;
  const blockedCount = statusCounts.find((entry) => entry.key === "blocked")?.count ?? 0;
  const pip = !showList ? (stoppedCount > 0 ? "error" : blockedCount > 0 ? "warn" : null) : null;
  const create = () => onOpen("create");
  const createProject = () => onOpen("create-project");
  const addTarget = () => onOpen("add-target");
  const viewSwitch = <ViewSwitch value={viewMode} onChange={(value) => actions.setViewMode(value)} vertical={!mobile} pip={pip} />;
  const system = <SystemButtons vertical={!mobile} themeId={!mobile} targetIssue={targetList.some((target) => target.configurationIssue)} onTargets={() => onOpen("targets")} onSettings={onSettings} />;
  const dot = <ConnectionDot connection={connection} tooltip={mobile ? "top" : "right"} />;
  const panel = (mobile || panelMounted) && <SidebarPanel mobile={mobile} projectView={projectView} sessions={sessions} targetList={targetList} projects={projects} unreadableSessions={unreadableSessions} service={service}
    statusCounts={statusCounts} broken={connection.broken} rows={rowContext} creating={creating} actions={actions} onOpen={onOpen} onSelected={onSelected} onSessionAction={onSessionAction} onViewUnreadable={setViewingUnreadable} />;
  const closeCompact = (event: KeyboardEvent<HTMLElement>) => {
    if (!compact || collapsed || event.key !== "Escape" || event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return;
    event.preventDefault();
    onClose();
    document.getElementById("toggle-session-sidebar")?.focus();
  };
  return (
    <Flex component="aside" direction={mobile ? "column" : "row"} className="management-sidebar" data-collapsed={showList ? undefined : "true"} aria-label={t("sidebar.sidebar.label")}
      onKeyDown={closeCompact} onKeyDownCapture={(event) => {
        // The focused row's preview consumes Escape before it can bubble to the sidebar.
        if (event.target instanceof HTMLElement && event.target.dataset.action === "select-session") closeCompact(event);
      }}>
      {mobile
        ? <><PhoneSidebarTop creating={creating} onCreate={create} onCreateProject={createProject} onAddTarget={addTarget} onClose={onClose} viewSwitch={viewSwitch} />{panel}<PhoneSidebarFoot connection={dot} system={system} /></>
        : <>
          <SidebarRail collapsed={collapsed} onToggleCollapse={onToggleCollapse} creating={creating} onCreate={create} onCreateProject={createProject} onAddTarget={addTarget} viewSwitch={viewSwitch} system={system} connection={dot} />
          <div className="management-sidebar-drawer" inert={collapsed || undefined} aria-hidden={collapsed || undefined}>{panel}</div>
        </>}
      <UnreadableReason issue={unreadableSessions.find((issue) => issue.key === viewingUnreadable)} onClose={() => setViewingUnreadable(null)} />
    </Flex>
  );
});
