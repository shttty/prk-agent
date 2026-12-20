import { useTranslation } from "react-i18next";
import { memo, useRef, useState, type Ref } from "react";
import { IconChevronDown, IconChevronUp, IconX, IconGitFork } from "@tabler/icons-react";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import { statusTone } from "../../sessions/details/status-tone.ts";
import { label } from "../../sessions/details/status-label.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { ActionIcon, Button, Flex, Text, UnstyledButton, Progress } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import type { SelectedRow } from "../../workbench/store/store-types.ts";
import type { WorkbenchActions } from "../../sessions/workbench-actions-types.ts";
import { machinePoint } from "../readings/machine-point.ts";
import { ChangesSection } from "./ChangesSection.tsx";
import { ChildrenSection } from "./ChildrenSection.tsx";
import { CustomSection } from "./CustomSection.tsx";
import { HostSection } from "./HostSection.tsx";
import { KernelSection } from "./KernelSection.tsx";
import { MachineSection } from "./MachineSection.tsx";
import { ProcessesSection } from "./ProcessesSection.tsx";
import { COLLECTOR_LABELS } from "./monitor-panel-constants.ts";
import useMonitorHistory from "./use-monitor-history.ts";
import { useTicker } from "./use-ticker.ts";
import { childSessions } from "../readings/child-sessions.ts";
import { kernelMemory } from "../readings/kernel-memory.ts";
import { alertsOf } from "../readings/alerts-of.ts";
import { formatBytes } from "../readings/format-bytes.ts";
import { statusPriority } from "../../sessions/sidebar/grouping/status-priority.ts";
import { PackedButton } from "./PackedButton.tsx";
import "./monitor-panel.css";
import "./monitor-metrics.css";

type MonitorPanelProps = { activityRef: Ref<HTMLDivElement>; onClose: () => void; actions: WorkbenchActions; sessionRow: SelectedRow; mobile?: boolean; place: string; onOpenDiff: (path: string) => void; onSelectSession?: (sessionId: string) => void };

/** Monitor region: memoized; its sections subscribe to the store fields they read. */
function MonitorPanel({ activityRef, onClose, actions, sessionRow, mobile, place, onOpenDiff, onSelectSession }: MonitorPanelProps) {
  const { t } = useTranslation();
  const [detailed, setDetailed] = useState(false);
  const state = useWorkbench(store => store.session.snapshot?.state) ?? sessionRow.state;
  const now = useTicker();
  const { history, error, retry } = useMonitorHistory(actions, sessionRow.sessionId, sessionRow.target, sessionRow.monitor);
  const monitor = sessionRow.monitor;
  const points = history ? history.machine.filter(({ at }) => at >= now - history.windowMs).map(machinePoint) : [];
  const collector = monitor?.state;
  const collectorLabel = collector && COLLECTOR_LABELS.get(collector);
  const note = collector === "error" ? monitor?.error || t("monitor.status.error") : collector === "stopped" && monitor?.machine ? t("monitor.panel.sleeping") : collectorLabel && t(collectorLabel);
  const kernel = useWorkbench(store => store.selectedSessionId === sessionRow.sessionId ? store.session.snapshot?.kernel : undefined) ?? sessionRow.kernel;
  const memory = kernelMemory(kernel?.memory);
  const stale = kernel?.state !== "idle" && kernel?.state !== "busy";
  const sessions = useWorkbench(store => store.sessions);
  const targets = useWorkbench(store => store.targets);
  const children = childSessions(sessions, sessionRow.sessionId, targets);
  const lead = children.reduce<typeof children[number] | undefined>((first, child) => !first || statusPriority(child.state.key) > statusPriority(first.state.key) ? child : first, undefined);
  const body = useRef<HTMLDivElement>(null);
  const machine = <MachineSection detailed={detailed} monitor={monitor} now={now} history={points} windowMs={history?.windowMs ?? null} />;
  const notices = <>
    {note && collector !== "ok" ? <InlineAlert className={collector === "error" ? "pi-monitor-error" : "pi-monitor-note"} color={collector === "error" ? "red" : "gray"} id="monitor-note" role={collector === "error" ? "alert" : "status"}>{note}</InlineAlert> : null}
    {error ? <InlineAlert className="pi-monitor-error">{error} <Button id="monitor-history-retry" size="compact-xs" variant="default" onClick={retry}>{t("monitor.panel.retry")}</Button></InlineAlert> : null}
  </>;
  return <Flex component="aside" direction="column" className="pi-monitor-panel" data-mobile={mobile ? "true" : undefined} data-detailed={detailed} aria-label={t("monitor.panel.label")}>
    <Flex component="header" align="center" gap={9} flex="none" className="pi-monitor-head">
      <StatusDot tone={statusTone(state)} size={8} />
      <Text component="h2" truncate="end" className="pi-monitor-title" title={place}>{place || t("monitor.panel.title")}</Text>
      <Text component="span" truncate="end" c="var(--pi-muted)" fz={mobile ? 13 : 12.5}>{label(state)}</Text>
      <ActionIcon variant="subtle" color="gray" size={29} ms="auto" me={-7} aria-label={t("shell.page.closeMonitor")} data-action="close-monitor" onClick={onClose}><IconX size={16} stroke={1.6} /></ActionIcon>
    </Flex>
    <Flex direction="column" className="pi-monitor-card-body" id="monitor-card" data-collector={collector ?? "none"} data-session-id={sessionRow.sessionId} data-target={sessionRow.target}>
      {!detailed && <div className="pi-monitor-overview">
        {notices}{machine}
        {memory && <Flex className="pi-monitor-kernel" align="center" gap={11} data-stale={stale} data-alert={alertsOf(sessionRow).memory}>
          Kernel
          {memory.percent !== null && <Progress flex={1} size={3} value={Math.min(memory.percent, 100)} color="currentColor" bg="var(--pi-line-strong)" aria-label={t("monitor.memory.usage")} />}
          <span>{formatBytes(memory.used)}{memory.limit ? ` / ${formatBytes(memory.limit)}` : ""}{stale && t("monitor.kernel.stale")}</span>
        </Flex>}
      </div>}
      <Flex component={UnstyledButton} className="pi-monitor-unfold" align="center" justify="center" gap={6} data-action="monitor-details" aria-expanded={detailed} onClick={() => {
        body.current?.scrollTo(0, 0);
        setDetailed(value => !value);
      }}>
        {detailed ? t("monitor.panel.less") : t("monitor.panel.more")}
        {detailed ? <IconChevronUp size={14} stroke={1.6} /> : <IconChevronDown size={14} stroke={1.6} />}
      </Flex>
      <div className="pi-monitor-scroll" ref={body}>
        {detailed && <>{notices}{machine}</>}
        <div hidden={!detailed}>
          <CustomSection metrics={monitor?.customMetrics} history={history} now={now} />
          <KernelSection actions={actions} sessionRow={sessionRow} kernel={kernel} />
          <HostSection remoteHost={monitor?.remoteHost} />
        </div>
        <div hidden={detailed}>
          {!detailed && <div ref={activityRef} data-monitor-session={sessionRow.sessionId} />}
          <ChildrenSection actions={actions} childrenRows={children} now={now} onSelect={onSelectSession} />
        </div>
        <ProcessesSection detailed={detailed} processes={monitor?.processes} truncated={monitor?.processesTruncated} />
        {(detailed || monitor?.changes?.files.length || monitor?.changes?.error) ? <ChangesSection monitor={monitor} now={now} onOpen={onOpenDiff} /> : null}
      </div>
    </Flex>
    {detailed && <form className="pi-monitor-packed" onSubmit={event => {
      event.preventDefault();
      const submitter = event.nativeEvent instanceof SubmitEvent ? event.nativeEvent.submitter : null;
      const part = submitter instanceof HTMLButtonElement ? submitter.value : "";
      setDetailed(false);
      requestAnimationFrame(() => {
        const heading = body.current?.querySelector<HTMLElement>(part === "children" ? "#monitor-children .pi-monitor-fold, #monitor-children.pi-monitor-empty" : `[data-activity="${part}"] > summary`);
        if (heading?.getAttribute("aria-expanded") === "false") heading.click();
        heading?.focus({ preventScroll: true });
        heading?.scrollIntoView({ block: "nearest" });
      });
    }}>
      <div ref={activityRef} data-monitor-session={sessionRow.sessionId} data-packed="true" />
      <PackedButton part="children" icon={IconGitFork} name={t("monitor.children.title")} count={children.length} tone={lead?.state.tone} />
    </form>}
  </Flex>;
}
export default memo(MonitorPanel);
