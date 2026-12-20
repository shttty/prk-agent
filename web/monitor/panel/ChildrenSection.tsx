import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useRef, useState } from "react";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import type { WorkbenchActions } from "../../sessions/workbench-actions-types.ts";
import type { ChildSession } from "../readings/child-sessions.ts";
import { childrenSummary } from "../readings/children-summary.ts";
import { ChildSessionRow, type ChildStopPhase } from "./ChildSessionRow.tsx";
import { FoldSection } from "./FoldSection.tsx";
import { CHILD_STOP_ARM_MS, STOPPABLE_CHILD_STATES, stopChildSession } from "./stop-child-session.ts";

type ChildrenSectionProps = {
  actions: WorkbenchActions;
  childrenRows: ChildSession[];
  now: number;
  onSelect?: (sessionId: string) => void;
};

/** Child sessions this one manages: name, machine, state ("已交付" once the result is handed in), run time and
 * inline two-step stop for running children. A click selects the child; the heading counts them by state. */
export function ChildrenSection({ actions, childrenRows: children, now, onSelect }: ChildrenSectionProps) {
  const { t } = useTranslation();
  const [armedId, setArmedId] = useState<string | null>(null);
  const [stoppingIds, setStoppingIds] = useState<ReadonlySet<string>>(() => new Set());
  const [error, setError] = useState("");
  const armTimerRef = useRef<number | null>(null);
  const errorTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const clearArmTimer = useCallback(() => {
    if (armTimerRef.current !== null) {
      window.clearTimeout(armTimerRef.current);
      armTimerRef.current = null;
    }
  }, []);

  const clearErrorTimer = useCallback(() => {
    if (errorTimerRef.current !== null) {
      window.clearTimeout(errorTimerRef.current);
      errorTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearArmTimer();
      clearErrorTimer();
    };
  }, [clearArmTimer, clearErrorTimer]);

  const disarm = useCallback((childId?: string) => {
    setArmedId((current) => {
      if (childId !== undefined && current !== childId) return current;
      clearArmTimer();
      return null;
    });
  }, [clearArmTimer]);

  const arm = useCallback((childId: string) => {
    clearArmTimer();
    setArmedId(childId);
    armTimerRef.current = window.setTimeout(() => {
      armTimerRef.current = null;
      if (mountedRef.current) setArmedId((current) => (current === childId ? null : current));
    }, CHILD_STOP_ARM_MS);
  }, [clearArmTimer]);

  const showError = useCallback((message: string) => {
    clearErrorTimer();
    setError(message);
    errorTimerRef.current = window.setTimeout(() => {
      errorTimerRef.current = null;
      if (mountedRef.current) setError("");
    }, CHILD_STOP_ARM_MS);
  }, [clearErrorTimer]);

  const confirmStop = useCallback(async (childId: string) => {
    disarm(childId);
    clearErrorTimer();
    setError("");
    setStoppingIds((previous) => (previous.has(childId) ? previous : new Set(previous).add(childId)));
    try {
      const result = await stopChildSession(actions.api, childId);
      if (mountedRef.current && !result.ok) showError(result.message);
    } catch (failure) {
      if (mountedRef.current) showError(failure instanceof Error ? failure.message : t("monitor.children.stopFailed"));
    } finally {
      if (mountedRef.current) {
        setStoppingIds((previous) => {
          if (!previous.has(childId)) return previous;
          const next = new Set(previous);
          next.delete(childId);
          return next;
        });
      }
    }
  }, [actions.api, clearErrorTimer, disarm, showError, t]);

  const armedStillStoppable = armedId !== null
    && children.some((child) => child.sessionId === armedId && STOPPABLE_CHILD_STATES.has(child.state.key));

  useEffect(() => {
    if (armedId !== null && !armedStillStoppable) disarm(armedId);
  }, [armedId, armedStillStoppable, disarm]);

  if (!children.length) return <section id="monitor-children" className="pi-monitor-section pi-monitor-empty" data-count="0">
    {t("monitor.children.title")} <span>0</span>
  </section>;
  const { counts, text, details } = childrenSummary(children);
  return <FoldSection name="children" title={t("monitor.children.title")} summary={text} details={details} id="monitor-children" data-count={children.length} data-running={counts.running ?? 0} data-delivered={counts.delivered ?? 0} aria-label={t("monitor.children.label")}>
    <ul className="pi-monitor-children">
      {children.map((child) => {
        const stoppable = STOPPABLE_CHILD_STATES.has(child.state.key);
        const phase: ChildStopPhase = stoppingIds.has(child.sessionId)
          ? "stopping"
          : armedStillStoppable && armedId === child.sessionId
            ? "armed"
            : "idle";
        return <ChildSessionRow
          key={child.sessionId}
          child={child}
          now={now}
          stoppable={stoppable}
          phase={phase}
          onSelect={onSelect}
          onArm={arm}
          onDisarm={disarm}
          onConfirmStop={(id) => void confirmStop(id)}
        />;
      })}
    </ul>
    {error ? <InlineAlert className="pi-monitor-error">{error}</InlineAlert> : null}
  </FoldSection>;
}
