import { useTranslation } from "react-i18next";
import { memo, useState, type Ref } from "react";
import { IconChevronDown, IconChevronUp, IconX } from "@tabler/icons-react";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import { statusTone } from "../../sessions/details/status-tone.ts";
import { label } from "../../sessions/details/status-label.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { ActionIcon, Button, Flex, Text } from "@mantine/core";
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
import "@fontsource-variable/manrope/wght.css";
import "./monitor-panel.css";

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
  const note = collector === "error" ? monitor?.error : collector === "stopped" && monitor?.machine ? t("monitor.panel.sleeping") : collectorLabel && t(collectorLabel);
  return <Flex component="aside" direction="column" className="pi-monitor-panel" data-mobile={mobile ? "true" : undefined} aria-label={t("monitor.panel.label")}>
    <Flex component="header" align="center" gap={9} flex="none" pt={9} pr={10} pb={4} pl={16}>
      <StatusDot tone={statusTone(state)} size={8} />
      <Text component="h2" truncate="end" className="pi-monitor-title" title={place}>{place || t("monitor.panel.title")}</Text>
      <Text component="span" truncate="end" c="var(--pi-muted)" fz={12.5}>{label(state)}</Text>
      <ActionIcon variant="subtle" color="gray" size={34} ms="auto" aria-label={t("shell.page.closeMonitor")} data-action="close-monitor" onClick={onClose}><IconX size={17} stroke={1.6} /></ActionIcon>
    </Flex>
    <Flex direction="column" className="pi-monitor-card-body" id="monitor-card" data-collector={collector ?? "none"} data-session-id={sessionRow.sessionId} data-target={sessionRow.target}>
      {note && collector !== "ok" ? <InlineAlert className={collector === "error" ? "pi-monitor-error" : "pi-monitor-note"} color={collector === "error" ? "red" : "gray"} id="monitor-note" role={collector === "error" ? "alert" : "status"}>{note}</InlineAlert> : null}
      {error ? <InlineAlert className="pi-monitor-error">{error} <Button id="monitor-history-retry" size="compact-xs" variant="default" onClick={retry}>{t("monitor.panel.retry")}</Button></InlineAlert> : null}
      <Button variant="subtle" color="gray" size="xs" mx={10} mb={4} data-action="monitor-details" aria-expanded={detailed} onClick={() => setDetailed(value => !value)} rightSection={detailed ? <IconChevronUp size={15} /> : <IconChevronDown size={15} />}>
        {detailed ? t("monitor.panel.less") : t("monitor.panel.more")}
      </Button>
      <MachineSection detailed={detailed} monitor={monitor} now={now} history={points} windowMs={history?.windowMs ?? null} />
      {!detailed && <div ref={activityRef} data-monitor-session={sessionRow.sessionId} />}
      <div hidden={!detailed}>
        <CustomSection metrics={monitor?.customMetrics} history={history} now={now} />
        <KernelSection actions={actions} sessionRow={sessionRow} />
        <HostSection remoteHost={monitor?.remoteHost} />
      </div>
      <ProcessesSection processes={monitor?.processes} truncated={monitor?.processesTruncated} />
      <ChildrenSection actions={actions} sessionId={sessionRow.sessionId} now={now} onSelect={onSelectSession} />
      <ChangesSection monitor={monitor} now={now} onOpen={onOpenDiff} />
    </Flex>
  </Flex>;
}
export default memo(MonitorPanel);
