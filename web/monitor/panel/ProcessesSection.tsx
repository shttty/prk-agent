import { Flex } from "@mantine/core";
import type { MonitoredProcess } from "../../../src/gateway/wire/web-types.ts";
import { formatBytes } from "../readings/format-bytes.ts";
import { processSummary } from "../readings/process-summary.ts";
import { FoldSection } from "./FoldSection.tsx";
import { MonitorDetails } from "./MonitorDetails.tsx";
import { SectionTitle } from "./SectionTitle.tsx";

const OWNER_LABELS: Record<MonitoredProcess["ownership"], string> = {
  root: "根进程", infrastructure: "辅助进程", managed: "受管", detached: "脱管", unknown: "归属未定",
};

function cpuReading(percent: number | null) {
  return percent === null ? "—" : `${percent.toFixed(1)}%`;
}

type ProcessesSectionProps = { processes: readonly MonitoredProcess[] | undefined; truncated: boolean | undefined };

/** The folded summary excludes roots and runner helpers; the expanded tree includes them. */
export function ProcessesSection({ processes, truncated }: ProcessesSectionProps) {
  if (!processes) return null;
  const { count, detached, text, cpuPercent: totalCpu, cpuCount } = processSummary(processes, truncated);
  if (!count) return <section className="pi-monitor-section" id="monitor-processes" data-count={0} aria-label="后台进程"><SectionTitle flush>后台进程 <span className="pi-monitor-summary">无</span></SectionTitle></section>;
  return <FoldSection name="processes" title="后台进程" summary={text} id="monitor-processes" data-count={count} data-detached={detached} aria-label="后台进程" details={[
    ["进程数", `${count} 个${truncated ? "（部分进程）" : ""}`], ["脱管", `${detached} 个`],
    ["CPU 合计（1 核 = 100%）", cpuReading(totalCpu)],
    ["CPU 采样", cpuCount < count ? `${cpuCount} / ${count} 个进程` : null],
  ]}>
    <div className="pi-monitor-process-grid pi-monitor-process-head"><span>PID</span><span>命令</span><span>CPU</span><span>内存</span></div>
    <ul className="pi-monitor-processes">
      {processes.map(({ pid, command, cpuPercent, rssBytes, depth, kind, ownership }) => {
        const source = kind === "kernel" ? "Kernel" : "模型终端";
        const owner = OWNER_LABELS[ownership];
        const rss = formatBytes(rssBytes);
        return <MonitorDetails key={pid} touch heading={`PID ${pid} · ${source} · ${owner}`} rows={[
          ["CPU（1 核 = 100%）", cpuReading(cpuPercent)], ["常驻内存（RSS）", rss],
          ["命令", command && <code>{command}</code>],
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
    {truncated ? <span className="pi-monitor-age">仅显示部分进程。</span> : null}
  </FoldSection>;
}
