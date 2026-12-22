import { IconActivity } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { Ref } from "react";
import { Flex, UnstyledButton, type FlexProps } from "@mantine/core";
import { alertsOf } from "../readings/alerts-of.ts";
import { deltaLabel } from "../readings/delta-label.ts";
import { machineFacts } from "../readings/machine-facts.ts";
import type { MonitoredRow } from "../readings/monitor-types.ts";
import { MonitorTasks } from "./MonitorTasks.tsx";
import { useMonitorTasks } from "./use-monitor-tasks.ts";
import "./monitor-button.css";

type MonitorPillProps = FlexProps & { sessionRow: MonitoredRow & { sessionId: string }; opened: boolean; onToggle: () => void; ref?: Ref<HTMLButtonElement> };

/** Desktop monitor pill. `ref` and the other props come from the popover target it anchors (the panel). */
export function MonitorPill({ sessionRow, opened, onToggle, ref, ...anchor }: MonitorPillProps) {
  const { t } = useTranslation();
  const alerts = alertsOf(sessionRow);
  const delta = deltaLabel(sessionRow);
  const facts = machineFacts(sessionRow.monitor?.machine);
  const readings = facts.map(([label, value]) => `${label} ${value === null ? "—" : `${value}%`}`).join(" · ");
  const tasks = useMonitorTasks(sessionRow.sessionId);
  const description = [readings, tasks.description].filter(Boolean).join(" · ");
  return <Flex component={UnstyledButton} {...anchor} ref={ref} id="toggle-monitor" className="pi-monitor-pill" align="center" gap={6} h={33} px={10} aria-label={t("monitor.pill.label")} title={description || t("monitor.pill.title")} aria-description={description} aria-pressed={opened} data-alert={alerts.any ? "true" : undefined} data-delta={delta ?? undefined} onClick={onToggle}>
    <IconActivity size={20} stroke={1.6} aria-hidden="true" />
    {alerts.any ? <span className="pi-monitor-dot" aria-hidden="true" /> : null}
    {facts.length ? facts.slice(0, 2).map(([label, value]) => <Flex component="span" key={label} align="baseline" gap={4} className="pi-monitor-pill-fact"><span>{label}</span><b>{value ?? "—"}</b>{value !== null ? "%" : ""}</Flex>) : <span className="pi-monitor-pill-fact"><span>{t("monitor.pill.fallback")}</span></span>}
    {delta ? <span className="pi-monitor-delta">{delta}</span> : null}
    <MonitorTasks tasks={tasks} />
  </Flex>;
}
