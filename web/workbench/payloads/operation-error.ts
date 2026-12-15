import { t } from "../../i18n/assemble-i18n.ts";
import { isRecord } from "./is-record.ts";
import { safeText } from "./safe-text.ts";

const phases = new Map(Object.entries({
  connect: "failures.phase.connect", open: "failures.phase.open", send: "failures.phase.send", receive: "failures.phase.receive",
} as const));

export function operationError(value: unknown): string {
  if (!isRecord(value)) return "";
  const details = isRecord(value.details) ? value.details : {};
  const error = safeText(details.error) || t("failures.operation.unknown");
  if (value.code === "EXECUTION_FAILED") return t("failures.operation.execution", { error });
  if (value.code === "MODEL_REQUEST_FAILED") return t("failures.operation.request", { error });
  if (value.code !== "MODEL_CONNECTION_FAILED") return safeText(value.message);
  const raw = safeText(details.phase);
  const key = phases.get(raw);
  const phase = key ? t(key) : raw;
  const detail = [safeText(details.transport), phase && t("failures.phase.label", { phase })].filter(Boolean).join(" ");
  return detail ? t("failures.operation.connectionContext", { detail, error }) : t("failures.operation.connection", { error });
}
