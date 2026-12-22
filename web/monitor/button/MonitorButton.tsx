import { useTranslation } from "react-i18next";
import { ActionIcon, Flex, Indicator } from "@mantine/core";
import { IconActivity, IconMemory } from "@tabler/icons-react";
import { alertsOf } from "../readings/alerts-of.ts";
import { machineMemory } from "../readings/machine-memory.ts";
import { percent } from "../readings/percent.ts";
import type { MonitoredRow } from "../readings/monitor-types.ts";
import { MonitorTasks } from "./MonitorTasks.tsx";
import { useMonitorTasks } from "./use-monitor-tasks.ts";
import "./monitor-button.css";

type MonitorButtonProps = { sessionRow: MonitoredRow & { sessionId: string }; opened: boolean; onToggle: () => void };

export default function MonitorButton({ sessionRow, opened, onToggle }: MonitorButtonProps) {
  const { t } = useTranslation();
  const alerts = alertsOf(sessionRow);
  const machine = sessionRow.monitor?.machine;
  const load = machine?.load?.[0]?.toFixed(2) ?? "—";
  const memory = machineMemory(machine);
  const usage = memory?.total ? percent(memory.percent) : null;
  const mem = usage === null ? "—" : `${usage}%`;
  const tasks = useMonitorTasks(sessionRow.sessionId);
  const readings = [t("monitor.button.title", { load, memory: mem }), tasks.description].filter(Boolean).join(" · ");
  return <ActionIcon id="toggle-monitor" className="pi-monitor-toggle" variant={opened ? "light" : "subtle"} color="gray" size={38} w="auto" px={9}
    aria-label={t("monitor.button.label")} title={readings} aria-description={readings} aria-pressed={opened}
    data-alert={alerts.any ? "true" : undefined} onClick={onToggle}>
    <Indicator inline size={7} withBorder color="var(--pi-danger)" disabled={!alerts.any}>
      <Flex component="span" direction="column" gap={1} aria-hidden="true">
        <IconActivity size={14} stroke={1.8} />
        <IconMemory size={14} stroke={1.8} />
      </Flex>
    </Indicator>
    <Flex component="span" direction="column" gap={1} w="6ch" ml={4} ta="right" fz={11.5} fw={560} lh="14px" className="pi-monitor-readings">
      <span>{load}</span>
      <span>{mem}</span>
    </Flex>
    <MonitorTasks tasks={tasks} stacked />
  </ActionIcon>;
}
