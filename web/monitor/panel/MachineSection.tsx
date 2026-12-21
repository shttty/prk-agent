import { useTranslation } from "react-i18next";
import { Flex, Group, Text } from "@mantine/core";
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
  const primary = seriesOf(history, point => point.cpu);
  const secondary = seriesOf(history, point => point.mem);
  const interval = windowMs === null ? null : windowMs < 60000 ? t("monitor.machine.seconds", { count: windowMs / 1000 }) : t("monitor.machine.minutes", { count: Number((windowMs / 60000).toFixed(1)) });
  return <section className="pi-monitor-section is-machine" id="monitor-machine" data-status={machine ? "ok" : "none"} data-points={history.length} data-window-ms={windowMs} aria-label={t("monitor.machine.label")}>
    {machine && !detailed ? <>
      <Group justify="space-between" wrap="nowrap" gap={19} className="pi-monitor-glance">
        <Reading series="cpu" name="CPU" value={cpu} />
        <Reading series="memory" name={t("monitor.machine.memory")} value={memory ? percent(memory.percent) : null} />
      </Group>
      {window && (primary || secondary)
        ? <LineChart points={primary} memory={secondary} from={window[0]} to={window[1]} max={100} />
        : <div className="pi-chart" aria-hidden="true" />}
    </> : machine ? <>
      <Metric id="monitor-cpu" title="CPU" value={cpu} unit="%" detail={machine.cpu.cores ? t("monitor.machine.cores", { count: machine.cpu.cores }) : ""} points={primary} window={window} max={100} />
      <Metric id="monitor-memory" title={t("monitor.machine.memory")} value={memory ? percent(memory.percent) : null} unit="%" detail={memory ? `${formatBytes(memory.used)} / ${formatBytes(memory.total)}` : ""} points={secondary} window={window} max={100} />
      <Metric id="monitor-load" title={t("monitor.machine.load")} value={machine.load ? machine.load[0]?.toFixed(2) ?? null : null} detail={machine.load ? machine.load.slice(1).map((value) => value.toFixed(2)).join(t("monitor.machine.separator")) : ""} points={load} window={window} max={machine.cpu.cores ? Math.max(machine.cpu.cores / 2, ...(load ?? []).map(([, value]) => value)) : undefined} />
      <Metric id="monitor-disk" title={t("monitor.machine.disk")} value={disk ? percent(((disk.total - disk.free) / disk.total) * 100) : null} unit="%" detail={disk ? `${formatBytes(disk.total - disk.free)} / ${formatBytes(disk.total)}` : ""} points={seriesOf(history, (point) => point.disk)} window={window} max={100} />
      {machine.gpus.map((gpu, index) => <Metric key={index} id={`monitor-gpu-${index}`} title={machine.gpus.length > 1 ? `GPU ${index}` : "GPU"} value={percent(gpu.util)} unit="%" detail={`${gpu.name ? t("monitor.machine.gpuName", { name: gpu.name.replace(/^NVIDIA\s+(GeForce\s+)?/u, "") }) : ""}${formatBytes(gpu.memUsed)} / ${formatBytes(gpu.memTotal)}`} points={seriesOf(history, (point) => point.gpus[index])} window={window} max={100} />)}
    </> : <Text size="xs" c="dimmed">{t("monitor.machine.empty")}</Text>}
    {machine && <Group justify="space-between" gap={8} className="pi-monitor-window">
      <span>{interval && `−${interval}`}</span>
      {age !== null && <span id="monitor-machine-age" data-seconds={age} title={t("monitor.machine.age", { count: age })}>{age === 0 ? t("monitor.machine.now") : t("monitor.machine.age", { count: age })}</span>}
    </Group>}
  </section>;
}

function Reading({ series, name, value }: { series: string; name: string; value: number | null }) {
  return <Flex component="span" align="center" gap={6}>
    <i data-series={series} />{name}<b>{value ?? "—"}{value !== null && <small>%</small>}</b>
  </Flex>;
}
