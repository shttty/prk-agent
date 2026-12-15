import { t } from "../../i18n/assemble-i18n.ts";
const LABELS = { completed: "payloads.completion.completed", failed: "payloads.completion.failed", cancelled: "payloads.completion.cancelled", canceled: "payloads.completion.canceled", unknown: "payloads.completion.unknown" } as const;

export function completionLabel(status: string): string {
  const labels: Record<string, typeof LABELS[keyof typeof LABELS]> = LABELS;
  const key = labels[status];
  return key ? t(key) : status || t("payloads.completion.missing");
}
