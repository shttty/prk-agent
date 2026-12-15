import { t } from "../i18n/assemble-i18n.ts";
import type { SessionRow } from "../workbench/store/store-types.ts";

export function sessionTitle(row: Pick<SessionRow, "label">): string {
  return row.label?.trim() || t("session.create.newSession");
}
