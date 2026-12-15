import { t } from "../../i18n/assemble-i18n.ts";
import { useEffect, useEffectEvent, useState } from "react";
import type { MetricView, MonitorHistory } from "../../../src/gateway/wire/web-types.ts";
import type { WorkbenchActions } from "../../sessions/workbench-actions-types.ts";
import type { StampedMonitor } from "../readings/monitor-types.ts";

// App remounts the panel on session or target changes. Only a same-panel reopen can reuse its chart while fetching.
let lastHistory: { sessionId: string; target: string | undefined; history: MonitorHistory } | undefined;
type Stamped<Value> = { at: number; value: Value };

function appendSample<Value>(samples: readonly Stamped<Value>[], sample: Stamped<Value> | null | undefined, windowMs: number): readonly Stamped<Value>[] {
  const last = samples.at(-1);
  if (!sample || (last && last.at >= sample.at)) return samples;
  return [...samples.filter(({ at }) => at >= sample.at - windowMs), sample];
}

/** The history that seeds the charts (`GET .../monitor/history`) kept current from the session's live monitor, and the focus lease that asks the Gateway for fast sampling while the panel is open. */
export default function useMonitorHistory(actions: WorkbenchActions, sessionId: string, target: string | undefined, monitor: StampedMonitor | undefined) {
  const [history, setHistory] = useState<MonitorHistory | null>(() =>
    lastHistory?.sessionId === sessionId && lastHistory.target === target ? lastHistory.history : null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const ingest = useEffectEvent((seed?: MonitorHistory) => setHistory((previous) => {
    const base = seed ?? previous;
    if (!base) return base;
    const machine = monitor?.machine;
    const sample = machine ? { at: machine.sampledAt, value: machine } : null;
    const definitions = monitor?.customMetrics ?? base.customMetrics;
    return { ...base, machine: appendSample(base.machine, sample, base.windowMs), customMetrics: definitions.map((metric) => {
      const old = base.customMetrics.find(({ name }) => name === metric.name);
      const live: MetricView | undefined = monitor?.customMetrics.find(({ name }) => name === metric.name);
      return { name: metric.name, unit: metric.unit, chart: metric.chart, samples: appendSample(old?.samples ?? [], live?.sample, base.windowMs) };
    }) };
  }));
  const sampledAt = monitor?.machine?.sampledAt;
  const metrics = monitor?.customMetrics;
  useEffect(() => { ingest(); }, [sampledAt, metrics]);
  useEffect(() => { lastHistory = history ? { sessionId, target, history } : undefined; }, [sessionId, target, history]);
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const path = `/sessions/${encodeURIComponent(sessionId)}/monitor`;
    const beat = async () => {
      let next = 10000;
      try {
        const reply = await actions.api.post<{ leaseMs: number }>(`${path}/focus`, { open: true });
        next = Math.max(1, Math.floor(reply.leaseMs / 3));
      } catch { /* the next heartbeat retries */ }
      if (live) timer = setTimeout(() => void beat(), next);
    };
    setError("");
    actions.api.get<MonitorHistory>(`${path}/history`).then((reply) => {
      if (!live) return;
      ingest(reply);
      void beat();
    }).catch((failure: unknown) => { if (live) setError(failure instanceof Error ? failure.message : t("monitor.history.failed")); });
    return () => {
      live = false;
      clearTimeout(timer);
      void actions.api.post(`${path}/focus`, { open: false }).catch(() => {});
    };
  }, [actions, sessionId, attempt]);
  return { history, error, retry: () => setAttempt((value) => value + 1) };
}
