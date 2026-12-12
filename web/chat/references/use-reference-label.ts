import type { TaskPart } from "../../../shared/task-input/task-input-types.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";

export function useReferenceLabel(part?: TaskPart) {
  return useWorkbench((state) => {
    if (!part) return "";
    const { sessionId, type, name, path } = part;
    if (type === "target-file") return name || path || "文件";
    const row = sessionId ? state.sessions.get(sessionId) : undefined;
    if (type === "session") return [row?.label || name || sessionId, row?.projectName].filter(Boolean).join(" · ");
    const source = sessionId && sessionId === state.selectedSessionId ? "当前会话" : row?.label || sessionId;
    return [name || "引用", source].filter(Boolean).join(" · ");
  });
}
