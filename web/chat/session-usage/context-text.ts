import { t } from "../../i18n/assemble-i18n.ts";
import { formatCount } from "./format-count.ts";
import type { ContextUsageFacts } from "./session-usage-types.ts";
export function contextText(usage: ContextUsageFacts | null | undefined) {
  if (!usage) return t("usage.context.missing");
  const percent = typeof usage.percent === "number" && Number.isFinite(usage.percent) ? t("usage.context.percent", { percent: usage.percent.toFixed(1) }) : "";
  return `${formatCount(usage.tokens)} / ${formatCount(usage.contextWindow)} token${percent}`;
}
