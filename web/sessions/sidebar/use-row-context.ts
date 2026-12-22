import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import type { SessionRows, WorkbenchState } from "../../workbench/store/store-types.ts";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import type { RowContext } from "./sidebar-types.ts";

export function useRowContext(actions: WorkbenchActions) {
  const { t } = useTranslation();
  const sessions: SessionRows = useWorkbench((state: WorkbenchState) => state.sessions);
  const selectedSessionId: string | null = useWorkbench((state: WorkbenchState) => state.selectedSessionId);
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
  return useMemo<RowContext>(() => ({ sessions, selectedSessionId, entries, bindEntry, nativeActionPending, renaming, sessionManaging, recovering, archiving, projectMutating }),
    [sessions, selectedSessionId, entries, bindEntry, nativeActionPending, renaming, sessionManaging, recovering, archiving, projectMutating]);
}
