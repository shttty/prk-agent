import type { StatusTone } from "../../../design-system/status-dot/StatusDot.tsx";
import { BUSY_STATES } from "../sidebar-constants.ts";


export function stateTone(value: string | undefined): StatusTone {
  if (value === "background" || value === "detached") return value;
  if (value === "unavailable") return "error";
  if (value === "sleeping") return "sleep";
  if (value && BUSY_STATES.has(value)) return "run";
  if (value === "idle") return "ok";
  return "idle";
}
