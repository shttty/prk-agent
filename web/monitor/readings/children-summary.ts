import { IN_FLIGHT } from "../../sessions/children/in-flight.ts";
import { statusPriority } from "../../sessions/sidebar/grouping/status-priority.ts";
import type { ChildSession } from "./child-sessions.ts";

// Short words for the summary line; states not listed use their sidebar label.
import { stateLabel } from "../../sessions/sidebar/labels/state-label.ts";

const WORDS: Record<string, string> = { running: "运行中", blocked: "等待", stopped: "出错", background: stateLabel("background"), done: "有新结果", delivered: "已交付" };

/** How many child sessions sit in each sidebar state, as one line in sidebar priority ("1 等待 · 3 运行中 · 2 已交付"),
 * states with none left out. Everything still at work (starting, running, compacting, cancelling) counts as one "运行中". */
export function childrenSummary(children: readonly Pick<ChildSession, "state">[]) {
  const counts: Record<string, number> = {};
  const words: Record<string, string> = {};
  for (const { state } of children) {
    const key = IN_FLIGHT.has(state.key) || state.key === "compacting" ? "running" : state.key;
    counts[key] = (counts[key] ?? 0) + 1;
    words[key] = WORDS[key] ?? state.label;
  }
  const keys = Object.keys(counts).sort((a, b) => statusPriority(b) - statusPriority(a));
  const details = keys.map((key): [string, string] => [words[key] ?? key, `${counts[key]} 个`]);
  return { counts, details, text: keys.map((key) => `${counts[key]} ${words[key]}`).join(" · ") };
}
