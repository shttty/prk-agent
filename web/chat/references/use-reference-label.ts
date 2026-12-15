import { sessionTitle } from "../../sessions/session-title.ts";
import { useTranslation } from "react-i18next";
import type { TaskPart } from "../../../shared/task-input/task-input-types.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";

export function useReferenceLabel(part?: TaskPart) {
  const { t } = useTranslation();
  return useWorkbench((state) => {
    if (!part) return "";
    const { sessionId, type, name, path } = part;
    if (type === "target-file") return name || path || t("chat.reference.file");
    const row = sessionId ? state.sessions.get(sessionId) : undefined;
    if (type === "session") return [row ? sessionTitle(row) : name || sessionId, row?.projectName].filter(Boolean).join(t("chat.reference.sessionSeparator"));
    const source = sessionId && sessionId === state.selectedSessionId ? t("chat.reference.current") : row ? sessionTitle(row) : sessionId;
    return [name || t("chat.reference.quote"), source].filter(Boolean).join(t("chat.reference.quoteSeparator"));
  });
}
