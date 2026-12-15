import { useTranslation } from "react-i18next";
import "./memory-notice.css";
import NoteAccordion from "../../design-system/note-accordion/NoteAccordion.tsx";
import type { MemoryChange } from "../../../src/gateway/wire/web-types.ts";
import { Changes } from "./MemoryChanges.tsx";
import { actionMarks } from "./memory-notice-constants.ts";

export type MemoryNoticeDetails = { source: string; changes?: readonly MemoryChange[] };

export function MemoryNotice({ notice }: { notice: MemoryNoticeDetails }) {
  const { t } = useTranslation();
  const changes = notice.changes || [];
  const counts = new Map<string, number>();
  for (const change of changes) {
    const key = `${change.target} ${t(actionMarks[change.action])}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const details = [...counts].map(([key, count]) => `${key}${count}`).join(t("memoryNotice.update.separator"));
  const summary = notice.source === "control" ? t("memoryNotice.update.control", { details }) : t("memoryNotice.update.memory", { details });
  // The message row is a flex row; without a full width the notice shrinks to its content.
  return <NoteAccordion w="100%" data-memory-notice={notice.source} data-count={changes.length} title={summary}>
    <Changes changes={changes} />
  </NoteAccordion>;
}
