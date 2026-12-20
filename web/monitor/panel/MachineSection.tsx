import { useTranslation } from "react-i18next";
import { Flex, Group, SimpleGrid, Text } from "@mantine/core";
import { machineMemory } from "../readings/machine-memory.ts";
import type { MachinePoint, StampedMonitor } from "../readings/monitor-types.ts";
import { sampleAgeSeconds } from "../readings/sample-age-seconds.ts";
import { seriesOf } from "../readings/series-of.ts";
import { percent } from "../readings/percent.ts";
import { formatBytes } from "../readings/format-bytes.ts";
import LineChart from "./LineChart.tsx";
import { Metric } from "./Metric.tsx";

type MachineSectionProps = { detailed: boolean; monitor: StampedMonitor | undefined; now: number; history: readonly MachinePoint[]; windowMs: number | null };

export function MachineSection({ detailed, monitor, now, history, windowMs }: MachineSectionProps) {
  const { t } = useTranslation();
  const machine = monitor?.machine;
  const cpu = percent(machine?.cpu.pct);
  const memory = machineMemory(machine);
  const age = sampleAgeSeconds(monitor, machine, now);
  const window: [number, number] | null = windowMs === null ? null : [now - windowMs, now];
  const disk = machine?.disk;
  const load = seriesOf(history, (point) => point.load);
  return <section className="pi-monitor-section is-machine" id="monitor-machine" data-status={machine ? "ok" : "none"} data-points={history.length} data-window-ms={windowMs} aria-label={t("monitor.machine.label")}>
    {machine && !detailed ? <Flex direction="column" gap={5} px={16} pt={5}>
      <Group gap={18} fz={13} className="pi-monitor-glance">
        <span>CPU <b>{cpu === null ? "—" : `${cpu}%`}</b></span>
        <span>{t("monitor.machine.memory")} <b>{memory ? `${percent(memory.percent)}%` : "—"}</b></span>
      </Group>
      {window && <div className="pi-monitor-trends">
        {[seriesOf(history, point => point.cpu), seriesOf(history, point => point.mem)].map((points, index) => points &&
          <div key={index} data-series={index ? "memory" : "cpu"}><LineChart points={points} from={window[0]} to={window[1]} max={100} /></div>)}
      </div>}
    </Flex> : machine ? <SimpleGrid cols={2} spacing={8} px={12} pt={6}>
      <Metric id="monitor-cpu" title="CPU" value={cpu} unit="%" detail={machine.cpu.cores ? t("monitor.machine.cores", { count: machine.cpu.cores }) : ""} points={seriesOf(history, (point) => point.cpu)} window={window} max={100} />
      <Metric id="monitor-memory" title={t("monitor.machine.memory")} value={memory ? percent(memory.percent) : null} unit="%" detail={memory ? `${formatBytes(memory.used)} / ${formatBytes(memory.total)}` : ""} points={seriesOf(history, (point) => point.mem)} window={window} max={100} />
      <Metric id="monitor-load" title={t("monitor.machine.load")} value={machine.load ? machine.load[0]?.toFixed(2) ?? null : null} detail={machine.load ? machine.load.slice(1).map((value) => value.toFixed(2)).join(t("monitor.machine.separator")) : ""} points={load} window={window} max={machine.cpu.cores ? Math.max(machine.cpu.cores / 2, ...(load ?? []).map(([, value]) => value)) : undefined} />
      <Metric id="monitor-disk" title={t("monitor.machine.disk")} value={disk ? percent(((disk.total - disk.free) / disk.total) * 100) : null} unit="%" detail={disk ? `${formatBytes(disk.total - disk.free)} / ${formatBytes(disk.total)}` : ""} points={seriesOf(history, (point) => point.disk)} window={window} max={100} />
      {machine.gpus.map((gpu, index) => <Metric key={index} id={`monitor-gpu-${index}`} wide={machine.gpus.length % 2 === 1 && index === machine.gpus.length - 1} title={machine.gpus.length > 1 ? `GPU ${index}` : "GPU"} value={percent(gpu.util)} unit="%" detail={`${gpu.name ? t("monitor.machine.gpuName", { name: gpu.name.replace(/^NVIDIA\s+(GeForce\s+)?/u, "") }) : ""}${formatBytes(gpu.memUsed)} / ${formatBytes(gpu.memTotal)}`} points={seriesOf(history, (point) => point.gpus[index])} window={window} max={100} />)}
    </SimpleGrid> : <Text size="xs" c="dimmed">{t("monitor.machine.empty")}</Text>}
    <Group justify="space-between" gap={8} px={14} pt={6} pb={10} className="pi-monitor-window">
      <span aria-hidden={windowMs === null}>{windowMs === null ? "\u00a0" : windowMs < 60000 ? t("monitor.machine.seconds", { count: windowMs / 1000 }) : t("monitor.machine.minutes", { count: Number((windowMs / 60000).toFixed(1)) })}</span>
      {age !== null ? <span className="pi-monitor-age" id="monitor-machine-age" data-seconds={age}>{t("monitor.machine.age", { count: age })}</span> : null}
    </Group>
  </section>;
}
