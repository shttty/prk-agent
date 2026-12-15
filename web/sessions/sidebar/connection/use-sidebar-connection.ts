import type { StatusTone } from "../../../design-system/status-dot/StatusDot.tsx";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.js";
import type { Connection, WorkbenchState } from "../../../workbench/store/store-types.ts";

export type SidebarConnection = { status: Connection; tone: StatusTone; label: string; broken: string };

/** The live link as the sidebar reports it: a quiet dot while things are fine, and `broken` (the strip's text) while the
 * service is unreachable, or a dropped stream stays down past the connection grace (its banner is up). A session that
 * simply has no stream (closed, archived) is not a broken link. */
export function useSidebarConnection(): SidebarConnection {
  const service: WorkbenchState["service"] = useWorkbench((state: WorkbenchState) => state.service);
  const selected = useWorkbench((state: WorkbenchState) => Boolean(state.selectedSessionId));
  const sessionConnection: Connection = useWorkbench((state: WorkbenchState) => state.session.connection);
  const reconnecting = useWorkbench((state: WorkbenchState) => state.session.banner?.connection === "session" && state.session.connection === "connecting");
  const listDropped = useWorkbench((state: WorkbenchState) => state.session.banner?.connection === "workbench");
  const broken = service === "error" ? "无法连接服务" : listDropped ? "会话列表连接已断开 · 正在重连…" : reconnecting ? "连接已断开 · 正在重连…" : "";
  if (broken) return { status: "disconnected", tone: "error", label: broken, broken };
  if (service === "loading" || (selected && sessionConnection === "connecting")) return { status: "connecting", tone: "run", label: "正在连接…", broken: "" };
  return { status: "connected", tone: "ok", label: "实时更新", broken: "" };
}
