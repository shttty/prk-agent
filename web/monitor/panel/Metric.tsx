import { Flex, Group, Text } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import type { ChartPoints } from "../readings/monitor-types.ts";
import LineChart from "./LineChart.tsx";

type MetricProps = {
  id?: string;
  title: string;
  value: number | string | null;
  unit?: string;
  detail?: string;
  points: ChartPoints | null;
  window: [number, number] | null;
  max?: number;
  /** A custom metric's name: it marks the row and reports its own status. */
  name?: string;
  error?: string | null;
};

export function Metric({ id, title, value, unit, detail, points, window, max, name, error }: MetricProps) {
  return <Flex direction="column" className="pi-monitor-metric" id={id} data-metric={name} data-status={name ? error ? "error" : value === null ? "pending" : "ok" : undefined} data-points={points?.length ?? 0} data-first-at={points?.[0]?.[0]}>
    <Group align="baseline" gap={10} wrap="nowrap">
      <span className="pi-monitor-metric-title">{title}</span>
      <b className="pi-monitor-metric-value">{value ?? "—"}{value !== null && unit}</b>
      <Text component="span" ms="auto" ta="right" className="pi-monitor-metric-detail">{detail}</Text>
    </Group>
    {points && window
      ? <LineChart points={points} from={window[0]} to={window[1]} max={max} />
      : name === undefined ? <div className="pi-chart" aria-hidden="true" /> : null}
    {error ? <InlineAlert className="pi-monitor-error">{error}</InlineAlert> : null}
  </Flex>;
}
