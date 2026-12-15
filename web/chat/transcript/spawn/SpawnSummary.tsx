import { useTranslation } from "react-i18next";
import "./spawn.css";
import { DeliverySummary } from "../messages/peer/DeliverySummary.tsx";
import { useContext } from "react";
import StatusDot from "../../../design-system/status-dot/StatusDot.tsx";
import { PresentationContext } from "../presentation-context.ts";
import { TurnContext } from "../turns/turn-context.ts";
import { spawnedChildren } from "./spawned-children.ts";
import { SPAWN_TOOL } from "./spawned-children.ts";
import { statusTone } from "./status-tone.ts";
import { useTicker } from "../tool-calls/use-ticker.ts";
import { RunTime } from "../../../sessions/children/RunTime.jsx";
import { IN_FLIGHT } from "../../../sessions/children/in-flight.js";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";

/** One card for every child session a turn spawned: "N 个运行中 · M 个已交付", a row per child (name, machine, state,
 * run time when the row has `startedAt`) and, once handed in, its result summary quoted with who and where. All live
 * from the workbench rows. */
export function SpawnSummary() {
  const { t } = useTranslation();
  const message = useContext(TurnContext);
  const context = useContext(PresentationContext);
  const parts = message?.content ?? [];
  // Only a turn that spawned children reads the session list (most turns render nothing here).
  const spawns = parts.some((part) => part.type === "tool-call" && part.toolName === SPAWN_TOOL);
  const sessions = useWorkbench((state) => (spawns ? state.sessions : null));
  const targets = useWorkbench((state) => (spawns ? state.targets : null));
  const { total, rows } = spawnedChildren(parts, sessions, targets || []);
  // Ticks only while some child is still timing (has a start, no result yet).
  const now = useTicker(rows.some((row) => Number.isFinite(row.startedAt) && row.state.key !== "delivered"));
  if (!total) return null;
  const running = rows.filter((row) => IN_FLIGHT.has(row.state.key)).length;
  const delivered = rows.filter((row) => row.state.key === "delivered").length;
  return <div className="pi-spawn" data-count={total} data-running={running} data-delivered={delivered}>
    <div className="pi-spawn-head"><strong>{t("transcript.spawn.total", { count: total })}</strong><span>{t("transcript.spawn.running", { count: running })}{t("transcript.spawn.separator")}{t("transcript.spawn.delivered", { count: delivered })}</span></div>
    {rows.map((row) => <div key={row.sessionId} data-child={row.sessionId} data-state={row.state.key}>
      <button type="button" className="pi-spawn-row" data-action="select-child" onClick={() => void context?.actions?.selectSession?.(row.sessionId)}>
        <StatusDot tone={statusTone(row.state.tone)} size={6} /><span className="pi-spawn-name">{row.label}</span><span className="pi-spawn-place">{row.place}</span><span className="pi-spawn-state">{row.state.label}<RunTime startedAt={row.startedAt} finishedAt={row.finishedAt} delivered={row.state.key === "delivered"} now={now} /></span>
      </button>
      {row.state.key === "delivered" && row.summary ? <blockquote className="pi-spawn-result">
        <cite>{t("transcript.spawn.origin", { label: row.label, place: row.place })}</cite><DeliverySummary text={row.summary} />
      </blockquote> : null}
    </div>)}
  </div>;
}
