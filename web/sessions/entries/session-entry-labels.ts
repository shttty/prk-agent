import { t } from "../../i18n/assemble-i18n.ts";
import type { EntryRecord } from "../../../src/gateway/wire/web-types.ts";

export function sessionEntryLabels(entries: readonly EntryRecord[], sessionId: string | undefined): string {
  return entries.filter((entry) => entry.sessionId === sessionId).map((entry) => entry.label).join(t("sidebar.sessionEntryLabels.separator"));
}
