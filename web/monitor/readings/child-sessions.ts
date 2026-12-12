import type { PublicExecutionTarget } from "../../../src/gateway/wire/web-types.ts";
import type { SessionRow, SessionRows } from "../../workbench/store/store-types.ts";
import { rowState, type RowState } from "../../sessions/sidebar/labels/row-state.ts";

export type ChildSession = Pick<SessionRow, "sessionId" | "label" | "cwd" | "projectName" | "startedAt" | "finishedAt"> & {
  place: string;
  state: RowState;
};

/** The sessions `owner` manages (derivation.owner), newest first as the workbench lists them, each with where it runs
 * and the one state the sidebar shows for it. */
export function childSessions(sessions: SessionRows, owner: string, targets: readonly PublicExecutionTarget[]): ChildSession[] {
  const labelOf = (name: string) => targets.find((target) => target.id === name)?.label || name;
  return [...sessions.values()].filter((sessionRow) => sessionRow.derivation?.owner === owner && sessionRow.sessionId !== owner)
    .map((row) => ({
      sessionId: row.sessionId, label: row.label || row.sessionId, place: labelOf(row.target), state: rowState(row),
      cwd: row.cwd, projectName: row.projectName, startedAt: row.startedAt, finishedAt: row.finishedAt,
    }));
}
