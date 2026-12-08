import type { SessionRow } from "../../../workbench/store/store-types.ts";
import { BUSY_STATES } from "../sidebar-constants.ts";
import { stateLabel } from "./state-label.ts";
import { stateTone } from "./state-tone.ts";
import type { StatusTone } from "../../../design-system/status-dot/StatusDot.tsx";

export type RowState = { key: string; label: string; tone: StatusTone };
const DELIVERED_PHASES = new Set(["submitted", "delivered"]);

/** The one state a session row shows, and the dot tone that goes with it. A child session that handed in its result
 * (derivation phase submitted/delivered) and is not running again reads "已交付". */
export function rowState(sessionRow: SessionRow): RowState {
  if (sessionRow.blocked) return { key: "blocked", label: "等待处理", tone: "warn" };
  if (sessionRow.stopped) return { key: "stopped", label: "出错停下", tone: "error" };
  if (sessionRow.retryPending) return { key: "running", label: stateLabel("running"), tone: stateTone("running") };
  if (sessionRow.state === "background") return { key: "background", label: stateLabel("background"), tone: stateTone("background") };
  if (sessionRow.state === "idle" && sessionRow.monitor?.processes.some(({ kind, ownership }) => kind === "kernel" && ownership === "detached")) {
    return { key: "detached", label: stateLabel("detached"), tone: stateTone("detached") };
  }
  if (sessionRow.done && (sessionRow.state === "idle" || sessionRow.state === "sleeping")) return { key: "done", label: "有新结果", tone: "ok" };
  if (sessionRow.state === "running" && sessionRow.compacting) return { key: "compacting", label: "压缩中", tone: stateTone("running") };
  const phase = sessionRow.derivation?.phase;
  const delivered = phase !== undefined && DELIVERED_PHASES.has(phase) && !BUSY_STATES.has(sessionRow.state);
  return delivered ? { key: "delivered", label: "已交付", tone: "ok" } : { key: sessionRow.state, label: stateLabel(sessionRow.state), tone: stateTone(sessionRow.state) };
}
