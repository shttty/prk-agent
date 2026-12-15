import { t } from "../../i18n/assemble-i18n.ts";
import { stateLabel } from "../sidebar/labels/state-label.ts";

export const labels = { idle: "sessionDetails.statusLabel.idle", sleeping: "sessionDetails.statusLabel.sleeping", running: "sessionDetails.statusLabel.running", starting: "sessionDetails.statusLabel.starting", closing: "sessionDetails.statusLabel.closing", closed: "sessionDetails.statusLabel.closed", unavailable: "sessionDetails.statusLabel.unavailable", failed: "sessionDetails.statusLabel.failed", cancel_requested: "sessionDetails.statusLabel.cancelling", connected: "sessionDetails.statusLabel.connected", connecting: "sessionDetails.statusLabel.connecting", disconnected: "sessionDetails.statusLabel.disconnected", not_started: "sessionDetails.statusLabel.notStarted", busy: "sessionDetails.statusLabel.busy", unknown: "sessionDetails.statusLabel.unknown", dead: "sessionDetails.statusLabel.dead" } as const;

export function label(value: string | undefined): string {
  if (value === "background") return stateLabel(value);
  return value && Object.hasOwn(labels, value) ? t(labels[value as keyof typeof labels]) : value || "—";
}
