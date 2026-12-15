import { t } from "../../i18n/assemble-i18n.ts";
import { contextText } from "./context-text.ts";
import { formatCost } from "./format-cost.ts";
import { formatCount as count } from "./format-count.ts";
import type { ContextUsageFacts, SessionStats, UsageRow } from "./session-usage-types.ts";

/** Rows for a `<dl>`: context, messages, cumulative tokens and cost, as the SDK reports them. */
export function usageRows(stats: SessionStats | null | undefined, contextUsage: ContextUsageFacts | null | undefined): UsageRow[] {
  const rows: UsageRow[] = [["context", t("usage.rows.context"), contextText(contextUsage || stats?.contextUsage)]];
  if (stats && Number.isFinite(stats.totalMessages)) {
    rows.push(["messages", t("usage.rows.messages"), t("usage.rows.breakdown", { total: count(stats.totalMessages), user: count(stats.userMessages), assistant: count(stats.assistantMessages), tools: count(stats.toolCalls), count: stats.totalMessages })]);
  } else if (stats && Number.isFinite(stats.messageCount)) {
    rows.push(["messages", t("usage.rows.history"), t("usage.rows.historyCount", { total: count(stats.messageCount), count: stats.messageCount })]);
  }
  const tokens = stats?.tokens;
  if (tokens && typeof tokens === "object") {
    rows.push(["cumulative-tokens", t("usage.rows.tokens"), count(tokens.total)]);
    rows.push(["token-breakdown", t("usage.rows.details"), t("usage.rows.tokenBreakdown", { input: count(tokens.input), output: count(tokens.output), read: count(tokens.cacheRead), write: count(tokens.cacheWrite) })]);
    const hitRate = cacheHitRate(tokens);
    if (hitRate !== null) rows.push(["cache-hit-rate", t("usage.rows.hitRate"), `${(hitRate * 100).toFixed(1)}%`]);
  }
  if (stats && Number.isFinite(stats.cost)) rows.push(["cost", t("usage.rows.cost"), formatCost(stats.cost)]);
  return rows;
}

// Pi reports `input` without the cached part, so all prompt tokens are input + cacheRead + cacheWrite.
function cacheHitRate({ input, cacheRead, cacheWrite }: NonNullable<SessionStats["tokens"]>): number | null {
  if (typeof input !== "number" || typeof cacheRead !== "number" || typeof cacheWrite !== "number") return null;
  const prompt = input + cacheRead + cacheWrite;
  return prompt > 0 && Number.isFinite(prompt) ? cacheRead / prompt : null;
}
