import type { SessionRow, SessionRows } from "../../../workbench/store/store-types.ts";
import { rowState } from "../labels/row-state.ts";

/** Sessions that need the user, wherever they sit (folded groups and collapsed branches included): stopped on an error first, then waiting. */
export function attentionRows(sessions: SessionRows): SessionRow[] {
  const rows = [...sessions.values()].reverse();
  const keyed = (key: string) => rows.filter((row) => rowState(row).key === key);
  return [...keyed("stopped"), ...keyed("blocked")];
}
