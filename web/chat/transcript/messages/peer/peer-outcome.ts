import type { TFunction } from "i18next";
import type { PeerBody } from "./project-peer-body.ts";

export function peerOutcome(t: TFunction, report: PeerBody) {
  if (report.kind === "status") return report.outcome;
  if (report.kind === "result") return t("transcript.sender.delivered");
  if (report.kind === "text") return "";
  if (report.status === "cancelled") return t("transcript.sender.cancelled");
  if (report.status === "unknown") return t("transcript.sender.unknown");
  return t("transcript.sender.failed");
}
