import { useTranslation } from "react-i18next";
import { SimpleGrid } from "@mantine/core";
import type { MetricView, MonitorHistory } from "../../../src/gateway/wire/web-types.ts";
import type { ChartPoints } from "../readings/monitor-types.ts";
import { Metric } from "./Metric.tsx";
import { SectionTitle } from "./SectionTitle.tsx";

type CustomSectionProps = { metrics: readonly MetricView[] | undefined; history: MonitorHistory | null; now: number };

export function CustomSection({ metrics, history, now }: CustomSectionProps) {
  const { t } = useTranslation();
  const definitions = metrics ?? history?.customMetrics;
  if (!definitions?.length) return null;
  const window: [number, number] | null = history ? [now - history.windowMs, now] : null;
  return <section className="pi-monitor-section" id="monitor-custom" aria-label={t("monitor.custom.label")}>
    <SectionTitle>{t("monitor.custom.title")}</SectionTitle>
    <SimpleGrid cols={2} spacing={8} px={12} pt={6}>
      {definitions.map((metric) => {
        const samples = history?.customMetrics.find(({ name }) => name === metric.name)?.samples ?? [];
        const result = ("sample" in metric ? metric.sample?.value : undefined) ?? samples.at(-1)?.value;
        const points: ChartPoints = [];
        if (window) for (const { at, value } of samples) if (at >= window[0] && typeof value.value === "number" && Number.isFinite(value.value)) points.push([at, value.value]);
        return <Metric key={metric.name} name={metric.name} title={metric.name} value={result?.value ?? null} unit={metric.unit} error={result?.error} points={points.length > 1 ? points : null} window={window} />;
      })}
    </SimpleGrid>
  </section>;
}
