import { useTranslation } from "react-i18next";
import { Flex } from "@mantine/core";
import type { MonitoredProcess } from "../../../src/gateway/wire/web-types.ts";
import { formatBytes } from "../readings/format-bytes.ts";
import { processSummary } from "../readings/process-summary.ts";
import { FoldSection } from "./FoldSection.tsx";
import { MonitorDetails } from "./MonitorDetails.tsx";
import { SectionTitle } from "./SectionTitle.tsx";

const OWNER_LABELS = {
  root: "monitor.processes.root", infrastructure: "monitor.processes.infrastructure", managed: "monitor.processes.managed", detached: "monitor.processes.detached", unknown: "monitor.processes.unknown",
} as const;

function cpuReading(percent: number | null) {
  return percent === null ? "—" : `${percent.toFixed(1)}%`;
}

type ProcessesSectionProps = { detailed: boolean; processes: readonly MonitoredProcess[] | undefined; truncated: boolean | undefined };

/** The folded summary excludes roots and runner helpers; the expanded tree includes them. */
export function ProcessesSection({ detailed, processes, truncated }: ProcessesSectionProps) {
  const { t } = useTranslation();
  if (!processes) return null;
  const { count, detached, text, cpuPercent: totalCpu, cpuCount } = processSummary(processes, truncated);
  if (!count && !detailed) return null;
  if (!count) return <section className="pi-monitor-section" id="monitor-processes" data-count={0} aria-label={t("monitor.processes.emptyLabel")}><SectionTitle flush>{t("monitor.processes.emptyTitle")} <span className="pi-monitor-summary">{t("monitor.processes.none")}</span></SectionTitle></section>;
  return <FoldSection name="processes" title={t("monitor.processes.title")} summary={text} id="monitor-processes" data-count={count} data-detached={detached} aria-label={t("monitor.processes.label")} details={[
    [t("monitor.processes.total"), truncated ? t("monitor.processes.partialCount", { count }) : t("monitor.processes.count", { count })], [t("monitor.processes.detachedLabel"), t("monitor.processes.detachedCount", { count: detached })],
    [t("monitor.processes.cpuTotal"), cpuReading(totalCpu)],
    [t("monitor.processes.sample"), cpuCount < count ? t("monitor.processes.sampled", { sampled: cpuCount, count }) : null],
  ]}>
    <div className="pi-monitor-process-grid pi-monitor-process-head"><span>PID</span><span>{t("monitor.processes.command")}</span><span>CPU</span><span>{t("monitor.processes.memory")}</span></div>
    <ul className="pi-monitor-processes">
      {processes.map(({ pid, command, cpuPercent, rssBytes, depth, kind, ownership }) => {
        const source = kind === "kernel" ? "Kernel" : t("monitor.processes.terminal");
        const owner = t(OWNER_LABELS[ownership]);
        const rss = formatBytes(rssBytes);
        return <MonitorDetails key={pid} touch heading={t("monitor.processes.heading", { pid, source, owner })} rows={[
          [t("monitor.processes.cpu"), cpuReading(cpuPercent)], [t("monitor.processes.rss"), rss],
          [t("monitor.processes.commandDetail"), command && <code>{command}</code>],
        ]}>
          <li className="pi-monitor-process-grid" tabIndex={0} data-pid={pid} data-process-owner={ownership} data-depth={depth}>
            <span>{pid}</span>
            <Flex component="span" gap={4} className="pi-monitor-process-label" ps={Math.min(5, depth) * 8}>
              <span className="pi-monitor-path">{command}</span>
              {ownership === "root" ? <small>{source}</small> : ownership === "detached" || ownership === "unknown" ? <small>{owner}</small> : null}
            </Flex>
            <span>{cpuPercent === null ? "—" : `${cpuPercent.toFixed(0)}%`}</span>
            <span>{rss}</span>
          </li>
        </MonitorDetails>;
      })}
    </ul>
    {truncated ? <span className="pi-monitor-age">{t("monitor.processes.partial")}</span> : null}
  </FoldSection>;
}
