import { useTranslation } from "react-i18next";
import { useMemo, useState } from "react";
import { Box, Flex, Text } from "@mantine/core";
import type { ProjectSnapshot, PublicExecutionTarget } from "../../../src/gateway/wire/web-types.ts";
import type { SessionRows, WorkbenchState } from "../../workbench/store/store-types.ts";
import type { UnreadableSession } from "../../workbench/payloads/payload-types.ts";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import { countUnread } from "./count-unread.ts";
import { ConnectionStrip } from "./connection/ConnectionStrip.tsx";
import { filterSidebarTree } from "./grouping/filter-sidebar-tree.ts";
import type { FoldCount } from "./grouping/fold-counts.ts";
import type { StatusFilter } from "./grouping/matches-status-filter.ts";
import { SearchResults } from "./SearchResults.tsx";
import { SidebarSearch } from "./search/SidebarSearch.tsx";
import { SessionGroupList } from "./SessionGroupList.tsx";
import { StatusFilterBar } from "./StatusFilterBar.tsx";
import type { OpenDialog, RowContext, SessionAction, TreeState } from "./sidebar-types.ts";
import { useSidebarGroups } from "./use-sidebar-groups.ts";

type SidebarPanelProps = {
  mobile: boolean; projectView: boolean; sessions: SessionRows; targetList: PublicExecutionTarget[]; projects: readonly ProjectSnapshot[]; unreadableSessions: UnreadableSession[]; service: WorkbenchState["service"];
  statusCounts: readonly FoldCount[]; broken: string; rows: RowContext; creating: boolean; actions: WorkbenchActions; onOpen: OpenDialog; onSelected: (sessionId: string) => void;
  onSessionAction: SessionAction; onViewUnreadable: (key: string) => void;
};

/** The sidebar's list column: the broken-link strip, search, status filter bar, then the grouped list (or, while searching, the matches). */
export function SidebarPanel({ mobile, projectView, sessions, targetList, projects, unreadableSessions, service, statusCounts, broken, rows, creating, actions, onOpen, onSelected, onSessionAction, onViewUnreadable }: SidebarPanelProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter | null>(null);
  const [filterCollapsedNodes, setFilterCollapsedNodes] = useState<ReadonlySet<string>>(() => new Set());
  const [filterOpenGroups, setFilterOpenGroups] = useState<Record<string, boolean>>({});
  const searching = query.trim() !== "";
  const searchExpanded = searchFocused || query !== "";
  const { tree, targets, groups, roots, sessionCount, ungroupedPresent } = useSidebarGroups(sessions, targetList, projects, unreadableSessions, projectView);
  const changeStatusFilter = (next: StatusFilter | null) => {
    setStatusFilter(next);
    setFilterCollapsedNodes(new Set());
    setFilterOpenGroups({});
  };
  const unread = useMemo(() => countUnread(sessions.values()), [sessions]);
  if (statusFilter === "unread" && !unread) setStatusFilter(null);
  const filtered = useMemo(
    () => (statusFilter ? filterSidebarTree(groups, tree.childrenOf, statusFilter) : null),
    [groups, tree.childrenOf, statusFilter],
  );
  const activeTree = useMemo<TreeState>(() => {
    if (!filtered) return tree;
    const toggle = (sessionId: string) => setFilterCollapsedNodes((current) => {
      const next = new Set(current);
      if (next.has(sessionId)) next.delete(sessionId); else next.add(sessionId);
      return next;
    });
    return { childrenOf: filtered.childrenOf, collapsed: filterCollapsedNodes, toggle };
  }, [filtered, tree, filterCollapsedNodes]);
  const activeLabel = statusCounts.find((entry) => entry.key === statusFilter)?.label ?? "";
  const shownGroups = filtered ? filtered.groups : groups;
  const toggleFilterGroup = (groupId: string) => setFilterOpenGroups((current) => ({ ...current, [groupId]: current[groupId] === false }));
  return <Flex direction="column" mih={0} className="management-sidebar-panel">
    <ConnectionStrip text={broken} />
    <Flex align="center" px={10} pt={2} pb={2} flex="none" className="management-top-bar" data-search-expanded={searchExpanded ? "true" : undefined}>
      <SidebarSearch value={query} onChange={setQuery} shortcut={!mobile && (!unread || searchExpanded)} expanded={searchExpanded} onFocusChange={setSearchFocused} />
      <div className="management-triage-collapse" aria-hidden={searchExpanded || undefined}>
        <StatusFilterBar unread={unread} onMarkAllRead={actions.markAllRead} counts={statusCounts} active={statusFilter} onChange={changeStatusFilter} hidden={searchExpanded} />
      </div>
    </Flex>
    <Box flex={1} mih={0} px={10} pt={10} pb={20} className="management-sidebar-list" data-session-list="" aria-label={searching ? t("sidebar.sidebarPanel.results") : projectView ? t("sidebar.sidebarPanel.projects") : t("sidebar.sidebarPanel.instances")}>
      {searching
        ? <SearchResults query={query} statusFilter={statusFilter} sessions={sessions} targets={targets} projectView={projectView} selectedSessionId={rows.selectedSessionId} onSelected={onSelected} />
        : filtered && filtered.groups.length === 0
          ? <Text size="sm" c="var(--pi-sidebar-dim)" px="xs" py="md" data-status-filter-empty={statusFilter ?? undefined}>{t("sidebar.sidebarPanel.noStatus", { activeLabel })}</Text>
          : <>
            {!filtered && groups.length === 1 && !sessionCount && <Text size="sm" c="var(--pi-sidebar-dim)" px="xs" py="md">{service === "error" ? t("sidebar.sidebarPanel.failed") : t("sidebar.sidebarPanel.empty")}</Text>}
            <SessionGroupList groups={shownGroups} roots={roots} ungroupedPresent={ungroupedPresent} projectView={projectView} filtering={Boolean(filtered)} filterOpenGroups={filterOpenGroups} onToggleFilterGroup={toggleFilterGroup}
              sessions={sessions} targetList={targetList} targets={targets} rows={rows} tree={activeTree}
              creating={creating} actions={actions} onOpen={onOpen} onSelected={onSelected} onSessionAction={onSessionAction} onViewUnreadable={onViewUnreadable} />
          </>}
    </Box>
  </Flex>;
}
