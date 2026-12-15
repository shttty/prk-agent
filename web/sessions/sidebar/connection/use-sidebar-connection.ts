import { t } from "../../../i18n/assemble-i18n.ts";
import type { StatusTone } from "../../../design-system/status-dot/StatusDot.tsx";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.js";
import type { Connection, WorkbenchState } from "../../../workbench/store/store-types.ts";

export type SidebarConnection = { status: Connection; tone: StatusTone; label: string; broken: string };

/** The live link as the sidebar reports it: a quiet dot while things are fine, and `broken` (the strip's text) while the
 * service is unreachable, or a dropped stream stays down past the connection grace, whatever holds the banner slot.
 * A session that simply has no stream (closed, archived) is not a broken link. */
export function useSidebarConnection(): SidebarConnection {
  const service: WorkbenchState["service"] = useWorkbench((state: WorkbenchState) => state.service);
  const selected = useWorkbench((state: WorkbenchState) => Boolean(state.selectedSessionId));
  const sessionConnection: Connection = useWorkbench((state: WorkbenchState) => state.session.connection);
  const linkLost = useWorkbench((state: WorkbenchState) => state.linkLost);
  const broken = service === "error" ? t("sidebar.useSidebarConnection.failed") : linkLost === "workbench" ? t("sidebar.useSidebarConnection.listLost") : linkLost === "session" ? t("sidebar.useSidebarConnection.lost") : "";
  if (broken) return { status: "disconnected", tone: "error", label: broken, broken };
  if (service === "loading" || (selected && sessionConnection === "connecting")) return { status: "connecting", tone: "run", label: t("sidebar.useSidebarConnection.connecting"), broken: "" };
  return { status: "connected", tone: "ok", label: t("sidebar.useSidebarConnection.connected"), broken: "" };
}
