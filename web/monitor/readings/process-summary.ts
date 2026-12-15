import { t } from "../../i18n/assemble-i18n.ts";
import type { MonitoredProcess } from "../../../src/gateway/wire/web-types.ts";

/** The session's background processes, everything under a kernel or model terminal except the root itself and the
 * runner's own helper, with their totals and the one-line summary "9 · 8 脱管 · CPU 6%" (no 脱管 part when none escaped;
 * "+" after the count when the sample was cut short). `cpuPercent` is null until a sample has a CPU reading; it is the
 * summed share of one core, so it can exceed 100. */
export function processSummary(processes: readonly MonitoredProcess[], truncated = false) {
  const background = processes.filter(({ depth, ownership }) => depth > 0 && ownership !== "infrastructure");
  const cpu = background.filter(({ cpuPercent }) => cpuPercent !== null);
  const count = background.length;
  const detached = background.filter(({ ownership }) => ownership === "detached").length;
  const cpuPercent = cpu.length ? cpu.reduce((total, { cpuPercent }) => total + (cpuPercent ?? 0), 0) : null;
  const parts = [`${count}${truncated ? "+" : ""}`, detached ? t("monitor.processSummary.detached", { count: detached }) : null,
    `CPU ${cpuPercent === null ? "—" : `${Math.round(cpuPercent)}%`}`];
  return { count, detached, cpuPercent, cpuCount: cpu.length, text: parts.filter(Boolean).join(t("monitor.processSummary.separator")) };
}
