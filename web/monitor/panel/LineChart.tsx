import { useId } from "react";
import type { ChartPoints } from "../readings/monitor-types.ts";

type LineChartProps = { points: ChartPoints | null; from: number; to: number; max?: number; memory?: ChartPoints | null };

/** The overview shares one time axis and percentage scale; individual charts also support signed values. */
export default function LineChart({ points, from, to, max, memory }: LineChartProps) {
  const gradient = `pi-chart-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const dual = memory !== undefined;
  const x = (time: number) => Math.max(0, Math.min(330, (time - from) / (to - from) * 330));
  function curve(samples: ChartPoints, series: "cpu" | "memory" | "metric") {
    const bottom = max === undefined ? Math.min(0, ...samples.map(([, value]) => value)) : 0;
    const top = max ?? Math.max(0, ...samples.map(([, value]) => value)) * 1.2;
    const y = (value: number) => 58 - ((Math.max(bottom, Math.min(value, top)) - bottom) / (top - bottom || 1)) * 55;
    const id = `${gradient}-${series}`;
    const ram = series === "memory";
    let line = "";
    let lastX = 0, lastY = 0;
    for (const [time, value] of samples) {
      const px = x(time), py = y(value);
      const handle = (px - lastX) * .4;
      line += line ? `C${(lastX + handle).toFixed(2)},${lastY.toFixed(2)} ${(px - handle).toFixed(2)},${py.toFixed(2)} ` : "M";
      line += `${px.toFixed(2)},${py.toFixed(2)}`;
      lastX = px;
      lastY = py;
    }
    return <g data-series={series}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="currentColor" stopOpacity={ram ? .09 : dual ? .20 : .23} />
        <stop offset="1" stopColor="currentColor" stopOpacity="0" />
      </linearGradient></defs>
      <path d={`${line}V61H${x(samples[0]?.[0] ?? from)}Z`} fill={`url(#${id})`} />
      <path className="pi-chart-line" d={line} stroke="currentColor" fill="none" strokeLinecap="round" strokeWidth={ram ? 1.25 : dual ? 1.6 : 1.4} vectorEffect="non-scaling-stroke" />
      {dual && <ellipse cx={lastX} cy={lastY} rx="2.6" ry="2" fill="currentColor" />}
    </g>;
  }
  return <svg className="pi-chart" viewBox="-1 0 335 63" preserveAspectRatio="none" aria-hidden="true">
    {dual && <path d="M0 3H330M0 30H330M0 57H330" stroke="var(--pi-line-strong)" strokeWidth=".8" strokeDasharray="3 5" />}
    {memory && curve(memory, "memory")}
    {points && curve(points, dual ? "cpu" : "metric")}
  </svg>;
}
