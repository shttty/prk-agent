import { useState } from "react";
import { Box, Flex, Text } from "@mantine/core";
import type { PublicExecutionTarget } from "../../../src/gateway/wire/web-types.ts";
import type { SessionRow, SessionRows, WorkbenchState } from "../../workbench/store/store-types.ts";
import type { UnreadableSession } from "../../workbench/payloads/payload-types.ts";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import { AttentionList } from "./AttentionList.tsx";
import { ConnectionStrip } from "./connection/ConnectionStrip.tsx";
import { SearchResults } from "./SearchResults.tsx";
import { SidebarSearch } from "./search/SidebarSearch.tsx";
import { SessionGroupList } from "./SessionGroupList.tsx";
import type { OpenDialog, RowContext, SessionAction } from "./sidebar-types.ts";
import { useSidebarGroups } from "./use-sidebar-groups.ts";

type SidebarPanelProps = {
  mobile: boolean; projectView: boolean; sessions: SessionRows; targetList: PublicExecutionTarget[]; unreadableSessions: UnreadableSession[]; service: WorkbenchState["service"];
  attention: SessionRow[]; broken: string; rows: RowContext; creating: boolean; actions: WorkbenchActions; onOpen: OpenDialog; onSelected: (sessionId: string) => void;
  onSessionAction: SessionAction; onViewUnreadable: (key: string) => void;
};

/** The sidebar's list column: the broken-link strip, search, "需要处理", then the grouped list (or, while searching, the matches). */
export function SidebarPanel({ mobile, projectView, sessions, targetList, unreadableSessions, service, attention, broken, rows, creating, actions, onOpen, onSelected, onSessionAction, onViewUnreadable }: SidebarPanelProps) {
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";
  const { tree, targets, groups, roots, sessionCount, ungroupedPresent } = useSidebarGroups(sessions, targetList, unreadableSessions, projectView);
  return <Flex direction="column" flex={1} miw={0} mih={0} className="management-sidebar-panel">
    <ConnectionStrip text={broken} />
    <SidebarSearch value={query} onChange={setQuery} shortcut={!mobile} />
    {!searching && <AttentionList rows={attention} targets={targets} projectView={projectView} selectedSessionId={rows.selectedSessionId} onSelected={onSelected} />}
    <Box flex={1} mih={0} px={6} pb={10} className="management-sidebar-list" data-session-list="" aria-label={searching ? "搜索结果" : projectView ? "按项目分组的会话" : "按实例分组的会话"}>
      {searching
        ? <SearchResults query={query} sessions={sessions} targets={targets} projectView={projectView} selectedSessionId={rows.selectedSessionId} onSelected={onSelected} />
        : <>
          {groups.length === 1 && !sessionCount && <Text size="sm" c="var(--pi-sidebar-dim)" px="xs" py="md">{service === "error" ? "无法读取会话列表。" : "暂无会话。"}</Text>}
          <SessionGroupList groups={groups} roots={roots} ungroupedPresent={ungroupedPresent} projectView={projectView} sessions={sessions} targetList={targetList} targets={targets} rows={rows} tree={tree}
            creating={creating} actions={actions} onOpen={onOpen} onSelected={onSelected} onSessionAction={onSessionAction} onViewUnreadable={onViewUnreadable} />
        </>}
    </Box>
  </Flex>;
}
