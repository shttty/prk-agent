import { t } from "../../i18n/assemble-i18n.ts";
import { IN_FLIGHT } from "../../sessions/children/in-flight.ts";
import { statusPriority } from "../../sessions/sidebar/grouping/status-priority.ts";
import type { ChildSession } from "./child-sessions.ts";

// Short words for the summary line; states not listed use their sidebar label.
import { stateLabel } from "../../sessions/sidebar/labels/state-label.ts";

const WORDS = new Map(Object.entries({ running: "monitor.summary.running", blocked: "monitor.summary.blocked", stopped: "monitor.summary.stopped", done: "monitor.summary.done", delivered: "monitor.summary.delivered" } as const));

/** How many child sessions sit in each sidebar state, as one line in sidebar priority ("1 等待 · 3 运行中 · 2 已交付"),
 * states with none left out. Everything still at work (starting, running, compacting, cancelling) counts as one "运行中". */
export function childrenSummary(children: readonly Pick<ChildSession, "state">[]) {
  const counts: Record<string, number> = {};
  const words: Record<string, string> = {};
  for (const { state } of children) {
    const key = IN_FLIGHT.has(state.key) || state.key === "compacting" ? "running" : state.key;
    counts[key] = (counts[key] ?? 0) + 1;
    const word = WORDS.get(key);
    words[key] = word ? t(word) : key === "background" ? stateLabel("background") : state.label;
  }
  const entries = Object.entries(counts).sort(([a], [b]) => statusPriority(b) - statusPriority(a));
  const details = entries.map(([key, count]): [string, string] => [words[key] ?? key, t("monitor.summary.total", { count })]);
  return { counts, details, text: entries.map(([key, count]) => `${count} ${words[key]}`).join(t("monitor.summary.separator")) };
}
