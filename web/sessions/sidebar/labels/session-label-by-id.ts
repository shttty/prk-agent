import { sessionTitle } from "../../session-title.ts";
import type { SessionRows } from "../../../workbench/store/store-types.ts";

export function sessionLabelById(sessions: SessionRows, id: string | null | undefined): string {
  const value = id?.trim();
  if (!value) return "—";
  const row = sessions.get(value);
  return row ? sessionTitle(row) : value;
}
