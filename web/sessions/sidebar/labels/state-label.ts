import { t } from "../../../i18n/assemble-i18n.ts";
export const STATUS_LABELS = {
  idle: "sidebar.stateLabel.idle",
  sleeping: "sidebar.stateLabel.sleeping",
  waking: "sidebar.stateLabel.waking",
  starting: "sidebar.stateLabel.starting",
  running: "sidebar.stateLabel.running",
  background: "sidebar.stateLabel.background",
  detached: "sidebar.stateLabel.detached",
  cancel_requested: "sidebar.stateLabel.cancelling",
  closing: "sidebar.stateLabel.closing",
  closed: "sidebar.stateLabel.closed",
  ended: "sidebar.stateLabel.ended",
  unavailable: "sidebar.stateLabel.unavailable",
  not_started: "sidebar.stateLabel.notStarted",
} as const;

export function stateLabel(value: string | undefined): string {
  return value && Object.hasOwn(STATUS_LABELS, value) ? t(STATUS_LABELS[value as keyof typeof STATUS_LABELS]) : value || "—";
}
