import { useTranslation } from "react-i18next";
import { IconArrowUpRight, IconPlayerStopFilled } from "@tabler/icons-react";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import { RunTime } from "../../sessions/children/RunTime.tsx";
import type { ChildSession } from "../readings/child-sessions.ts";
import { MonitorDetails } from "./MonitorDetails.tsx";

export type ChildStopPhase = "idle" | "armed" | "stopping";

type ChildSessionRowProps = {
  child: ChildSession;
  now: number;
  stoppable: boolean;
  phase: ChildStopPhase;
  onSelect?: (sessionId: string) => void;
  onArm: (sessionId: string) => void;
  onDisarm: (sessionId: string) => void;
  onConfirmStop: (sessionId: string) => void;
};

/** One child session row in MonitorPanel with hover-revealed (or mobile-visible) two-step inline stop. */
export function ChildSessionRow({ child, now, stoppable, phase, onSelect, onArm, onDisarm, onConfirmStop }: ChildSessionRowProps) {
  const { t } = useTranslation();
  const status = <>{child.state.label}<RunTime startedAt={child.startedAt} finishedAt={child.finishedAt} delivered={child.state.key === "delivered"} now={now} /></>;
  return (
    <li
      className="pi-monitor-child-row"
      data-stoppable={stoppable ? "true" : undefined}
      data-stop-phase={stoppable ? phase : undefined}
      onMouseLeave={() => { if (phase === "armed") onDisarm(child.sessionId); }}
      onBlur={(event) => {
        if (phase === "armed" && !event.currentTarget.contains(event.relatedTarget)) onDisarm(child.sessionId);
      }}
    >
      <MonitorDetails heading={child.label} rows={[
        [t("monitor.child.status"), status], [t("monitor.child.instance"), child.place], [t("monitor.child.project"), child.projectName],
        [t("monitor.child.cwd"), child.cwd && <code>{child.cwd}</code>],
        [t("monitor.child.id"), child.label === child.sessionId ? null : <code>{child.sessionId}</code>],
      ]}>
        <button type="button" className="pi-monitor-child-select" data-action="select-child" data-child={child.sessionId} data-state={child.state.key} onClick={() => { if (phase === "armed") onDisarm(child.sessionId); onSelect?.(child.sessionId); }}>
          <StatusDot tone={child.state.tone} size={6} />
          <span className="pi-monitor-path">{child.label}</span>
          <span className="pi-monitor-child-state">{status}</span>
          <IconArrowUpRight size={14} stroke={1.6} />
        </button>
      </MonitorDetails>
      {stoppable ? (
        <button
          type="button"
          className="pi-monitor-child-stop"
          data-action="stop-child"
          data-child={child.sessionId}
          data-stop-phase={phase}
          disabled={phase === "stopping"}
          aria-label={phase === "armed" ? t("monitor.child.confirmLabel", { label: child.label }) : t("monitor.child.stopLabel", { label: child.label })}
          title={phase === "armed" ? t("monitor.child.confirmTitle") : phase === "stopping" ? t("monitor.child.stoppingTitle") : t("monitor.child.stopTitle")}
          onClick={(event) => {
            event.stopPropagation();
            if (phase === "idle") onArm(child.sessionId);
            else if (phase === "armed") onConfirmStop(child.sessionId);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && phase === "armed") {
              event.preventDefault();
              event.stopPropagation();
              onDisarm(child.sessionId);
            }
          }}
        >
          <IconPlayerStopFilled size={11} />
          {phase === "armed" ? <span>{t("monitor.child.confirm")}</span> : phase === "stopping" ? <span>{t("monitor.child.stopping")}</span> : null}
        </button>
      ) : null}
    </li>
  );
}
